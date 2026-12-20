import { Router } from "express";
import Event from "../models/Event.js";
import { Entry } from "../models/Registration.js";
import { protect, allow, optionalAuth } from "../middleware/auth.js";
import { processClosings } from "./registration.js";
import {
  getFestival,
  asPublicEvent,
  eventState,
  validateEventDates,
  assertWorkshopLimit,
} from "../utils/festival.js";
import httpError from "../utils/httpError.js";
import { Venue } from "../models/Program.js";
import { need } from "../utils/program.js";
const router = Router();
async function attachEntryInfo(rows, user) {
  if (!rows.length) return rows;
  const ids = rows.map((row) => row._id);
  const participant = user?.role === "participant" ? user._id : null;
  const [confirmed, waiting, mine] = await Promise.all([
    Entry.aggregate([
      { $match: { event: { $in: ids }, status: "Confirmed" } },
      { $group: { _id: "$event", count: { $sum: 1 } } },
    ]),
    Entry.aggregate([
      { $match: { event: { $in: ids }, status: "Waiting" } },
      { $group: { _id: "$event", count: { $sum: 1 } } },
    ]),
    participant
      ? Entry.find({ event: { $in: ids }, members: participant })
          .sort({ seq: -1 })
          .select("event status")
      : Promise.resolve([]),
  ]);
  const confirmedByEvent = new Map(
    confirmed.map((item) => [String(item._id), item.count]),
  );
  const waitingByEvent = new Map(
    waiting.map((item) => [String(item._id), item.count]),
  );
  const statusByEvent = new Map();
  for (const entry of mine) {
    const key = String(entry.event);
    if (!statusByEvent.has(key)) statusByEvent.set(key, entry.status);
  }
  return rows.map((row) => {
    const key = String(row._id);
    const occupancy = confirmedByEvent.get(key) || 0;
    return {
      ...row,
      occupancy,
      vacancies: Math.max(0, row.capacity - occupancy),
      queueSize: waitingByEvent.get(key) || 0,
      ...(participant
        ? { myStatus: statusByEvent.get(key) || "None" }
        : {}),
    };
  });
}
function validateBody(body, festival) {
  if (!body.title?.trim() || !body.description?.trim())
    throw httpError(400, "Title and description are required.");
  if (!["Workshop", "Competition"].includes(body.format))
    throw httpError(400, "Format must be Workshop or Competition.");
  const { capacity, fee } = body;
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20)
    throw httpError(400, "Capacity must be a whole number from 1 to 20.");
  if (!Number.isInteger(fee) || fee < 0 || fee > 6500)
    throw httpError(
      400,
      "Entry fee must be a whole number from PKR 0 to PKR 6,500.",
    );
  const { open, close } = validateEventDates(
    body.openingAt,
    body.closingAt,
    festival,
  );
  return {
    title: body.title.trim(),
    description: body.description.trim(),
    format: body.format,
    capacity,
    fee,
    openingAt: open,
    closingAt: close,
  };
}
router.get("/", optionalAuth, async (req, res, next) => {
  try {
    await processClosings();
    const festival = await getFestival();
    const {
      q: rawQ = "",
      format = "",
      state = "",
      sort = "default",
      page = "1",
    } = req.query;
    const q = String(rawQ);
    const filter = {};
    if (req.user?.role === "admin") {
    } else if (req.user?.role === "organizer")
      filter.$or = [{ published: true }, { owner: req.user._id }];
    else filter.published = true;
    if (format) filter.format = format;
    const docs = await Event.find(filter).populate("owner", "name");
    let rows = docs.map((event) => asPublicEvent(event, festival.clock));
    if (q.trim()) {
      const query = q.trim().toLowerCase();
      rows = rows.filter(
        (event) =>
          event.title.toLowerCase().includes(query),
      );
    }
    if (state) rows = rows.filter((event) => event.state === state);
    const codeSort = (a, b) => a.code.localeCompare(b.code);
    if (sort === "feeAsc") rows.sort((a, b) => a.fee - b.fee || codeSort(a, b));
    else if (sort === "feeDesc")
      rows.sort((a, b) => b.fee - a.fee || codeSort(a, b));
    else if (sort === "closingAsc")
      rows.sort(
        (a, b) =>
          +new Date(a.closingAt) - +new Date(b.closingAt) || codeSort(a, b),
      );
    else if (sort === "closingDesc")
      rows.sort(
        (a, b) =>
          +new Date(b.closingAt) - +new Date(a.closingAt) || codeSort(a, b),
      );
    else
      rows.sort(
        (a, b) =>
          ["Open", "Upcoming", "Closed", "Draft"].indexOf(a.state) -
            ["Open", "Upcoming", "Closed", "Draft"].indexOf(b.state) ||
          +new Date(a.closingAt) - +new Date(b.closingAt) ||
          codeSort(a, b),
      );
    const total = rows.length;
    const currentPage = Math.max(1, Number(page) || 1);
    const pageRows = await attachEntryInfo(
      rows.slice((currentPage - 1) * 6, currentPage * 6),
      req.user,
    );
    res.json({
      events: pageRows,
      total,
      page: currentPage,
      pages: Math.max(1, Math.ceil(total / 6)),
      clock: festival.clock,
    });
  } catch (error) {
    next(error);
  }
});
router.get("/mine", protect, allow("organizer"), async (req, res, next) => {
  try {
    const festival = await getFestival();
    const events = await Event.find({ owner: req.user._id })
      .populate("owner", "name")
      .sort({ createdAt: -1 });
    res.json({
      events: events.map((event) => asPublicEvent(event, festival.clock)),
      total: events.length,
    });
  } catch (error) {
    next(error);
  }
});
router.get("/:id", optionalAuth, async (req, res, next) => {
  try {
    await processClosings();
    const festival = await getFestival();
    const event = await Event.findById(req.params.id).populate("owner", "name");
    if (!event) throw httpError(404, "Event not found.");
    if (
      !event.published &&
      (!req.user ||
        !(
          req.user.role === "admin" ||
          String(event.owner._id) === String(req.user._id)
        ))
    )
      throw httpError(404, "Event not found.");
    const [row] = await attachEntryInfo(
      [asPublicEvent(event, festival.clock)],
      req.user,
    );
    res.json({ event: row });
  } catch (error) {
    next(error);
  }
});
router.post("/", protect, allow("organizer"), async (req, res, next) => {
  try {
    const festival = await getFestival();
    const body = validateBody(req.body, festival);
    const code = String(req.body.code || "")
      .trim();
    if (!/^[A-Z0-9]+$/.test(code))
      throw httpError(
        400,
        "Event code must contain uppercase letters and digits only.",
      );
    if (await Event.exists({ code }))
      throw httpError(409, "Event code already exists.");
    const event = await Event.create({
      ...body,
      code,
      published: false,
      owner: req.user._id,
    });
    res.status(201).json({ event: asPublicEvent(event, festival.clock) });
  } catch (error) {
    next(error);
  }
});
router.put("/:id", protect, allow("organizer"), async (req, res, next) => {
  try {
    const festival = await getFestival();
    const event = await Event.findById(req.params.id);
    if (!event) throw httpError(404, "Event not found.");
    if (String(event.owner) !== String(req.user._id))
      throw httpError(403, "Only the event owner can edit this event.");
    if (event.isCancelled) throw httpError(409, "A cancelled event cannot be edited.");
    if (event.resultsPublished) throw httpError(409, "Published results lock this event.");
    const state = eventState(event, festival.clock);
    let patch = {};
    if (req.body.code !== undefined && req.body.code !== event.code) throw httpError(409, "Event code cannot be changed.");
    if (event.published && state !== "Upcoming") {
      if (!req.body.title?.trim() || !req.body.description?.trim())
        throw httpError(400, "Title and description are required.");
      const changed = ["format", "capacity", "fee", "openingAt", "closingAt"].some((key) =>
        req.body[key] !== undefined && (key.endsWith("At") ? +new Date(req.body[key]) !== +event[key] : req.body[key] !== event[key]));
      if (changed) throw httpError(409, "After opening, only title and description can be edited.");
      patch = {
        title: req.body.title.trim(),
        description: req.body.description.trim(),
      };
    } else patch = validateBody({ ...event.toObject(), ...req.body }, festival);
    if (event.venueId && patch.capacity !== undefined) {
      const v = await Venue.findById(event.venueId);
      if (v && need({ ...event.toObject(), ...patch }) > v.seats) throw httpError(409, `Venue ${v.code} has too few seats for this capacity.`);
    }
    const candidate = { ...event.toObject(), ...patch };
    await assertWorkshopLimit(candidate, event._id);
    Object.assign(event, patch);
    await event.save();
    res.json({ event: asPublicEvent(event, festival.clock) });
  } catch (error) {
    next(error);
  }
});
router.post(
  "/:id/publish",
  protect,
  allow("organizer"),
  async (req, res, next) => {
    try {
      const festival = await getFestival();
      const event = await Event.findById(req.params.id);
      if (!event) throw httpError(404, "Event not found.");
      if (String(event.owner) !== String(req.user._id))
        throw httpError(403, "Only the event owner can publish this event.");
      if (event.isCancelled) throw httpError(409, "A cancelled event cannot be published.");
      if (event.published) throw httpError(409, "Event is already published.");
      if (+festival.clock >= +event.openingAt)
        throw httpError(400, "An event can only be published before opening.");
      await assertWorkshopLimit({ ...event.toObject(), published: true });
      event.published = true;
      await event.save();
      festival.datesLocked = true;
      await festival.save();
      res.json({ event: asPublicEvent(event, festival.clock) });
    } catch (error) {
      next(error);
    }
  },
);
router.post(
  "/:id/unpublish",
  protect,
  allow("organizer"),
  async (req, res, next) => {
    try {
      const festival = await getFestival();
      const event = await Event.findById(req.params.id);
      if (!event) throw httpError(404, "Event not found.");
      if (String(event.owner) !== String(req.user._id))
        throw httpError(403, "Only the event owner can unpublish this event.");
      if (event.isCancelled) throw httpError(409, "A cancelled event cannot be reopened.");
      if (!event.published)
        throw httpError(409, "Event is already unpublished.");
      if (+festival.clock >= +event.openingAt)
        throw httpError(
          400,
          "An event can only be unpublished before opening.",
        );
      event.published = false;
      await event.save();
      res.json({ event: asPublicEvent(event, festival.clock) });
    } catch (error) {
      next(error);
    }
  },
);
export default router;
