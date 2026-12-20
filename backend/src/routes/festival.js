import { Router } from "express";
import Festival from "../models/Festival.js";
import Event from "../models/Event.js";
import User from "../models/User.js";
import { protect, allow } from "../middleware/auth.js";
import { getFestival, asPublicEvent } from "../utils/festival.js";
import httpError from "../utils/httpError.js";
const router = Router();
router.get("/", async (req, res, next) => {
  try {
    const festival = await getFestival();
    const events = await Event.find({ published: true }).populate(
      "owner",
      "name",
    );
    res.json({
      festival,
      publishedCount: events.length,
      deadlines: events.filter((e) => +e.closingAt > +festival.clock)
        .sort((a, b) => a.closingAt - b.closingAt || (a.code < b.code ? -1 : 1))
        .slice(0, 3).map((e) => asPublicEvent(e, festival.clock)),
      events: events.map((event) => asPublicEvent(event, festival.clock)),
    });
  } catch (error) {
    next(error);
  }
});
router.put("/", protect, allow("admin"), async (req, res, next) => {
  try {
    const festival = await getFestival();
    const { title, firstDate, clock } = req.body;
    if (!title?.trim() || !firstDate || !clock)
      throw httpError(
        400,
        "Festival title, first date and clock are required.",
      );
    if (festival.datesLocked && firstDate !== festival.firstDate)
      throw httpError(
        409,
        "Festival dates are locked after the first event is published.",
      );
    const nextClock = new Date(clock);
    nextClock.setSeconds(0, 0);
    if (Number.isNaN(+nextClock))
      throw httpError(400, "Enter a valid clock value.");
    if (+nextClock < +festival.clock)
      throw httpError(400, "Festival clock cannot move backwards.");
    const start = new Date(firstDate + "T00:00:00+05:00");
    if (Number.isNaN(+start)) throw httpError(400, "Enter a valid first date.");
    if (await Event.exists({ closingAt: { $gte: start } }))
      throw httpError(409, "This date would invalidate existing events.");
    festival.title = title.trim();
    festival.firstDate = firstDate;
    festival.clock = nextClock;
    await festival.save();
    res.json({ festival });
  } catch (error) {
    next(error);
  }
});
router.get("/stats", protect, allow("admin"), async (req, res, next) => {
  try {
    const festival = await getFestival();
    const users = await User.aggregate([
      { $group: { _id: "$role", count: { $sum: 1 } } },
    ]);
    const events = await Event.find();
    const eventStates = { Draft: 0, Upcoming: 0, Open: 0, Closed: 0, Cancelled: 0 };
    events.forEach((event) => {
      const state = event.isCancelled ? "Cancelled" : event.published
        ? +festival.clock < +event.openingAt
          ? "Upcoming"
          : +festival.clock < +event.closingAt
            ? "Open"
            : "Closed"
        : "Draft";
      eventStates[state]++;
    });
    const userCounts = users.reduce(
      (result, item) => ((result[item._id] = item.count), result),
      {},
    );
    res.json({
      users: userCounts,
      events: eventStates,
      totalUsers: users.reduce((sum, item) => sum + item.count, 0),
      totalEvents: events.length,
      formatCounts: {
        Workshop: events.filter((e) => e.format === "Workshop").length,
        Competition: events.filter((e) => e.format === "Competition").length,
      },
    });
  } catch (error) {
    next(error);
  }
});
export default router;
