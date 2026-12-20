import express from "express";
import Event from "../models/Event.js";
import User from "../models/User.js";
import * as Reg from "../models/Registration.js";
import { protect, allow } from "../middleware/auth.js";
import { getFestival, eventState } from "../utils/festival.js";
import httpError from "../utils/httpError.js";
import { Payment } from "../models/Program.js";
import { audit, conflictsFor } from "../utils/program.js";

const { Entry, Team, Invitation, Notice, Evaluation } = Reg;
const LIMIT = 3, ACTIVE = ["Confirmed", "Waiting"];
const router = express.Router();
let tail = Promise.resolve();
const serial = (fn) => { const run = tail.then(fn); tail = run.catch(() => {}); return run; };
const h = (fn) => (req, res, next) =>
  (req.method === "GET" ? fn(req, res) : serial(() => fn(req, res)))
    .catch((e) => next(e.code === 11000 ? httpError(409, "An active entry already exists.") : e));
const same = (a, b) => String(a) === String(b);
const used = (user) => Entry.countDocuments({ members: user, status: "Confirmed" });
const names = "name email division";
const rank = (d) => ({ A: 0, B: 1, C: 2 }[d] ?? 3);
const byQueue = (a, b) => rank(a.division) - rank(b.division) || a.seq - b.seq;
const byEvent = (a, b) => a.capacity - b.capacity || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0);

async function notify(users, data) {
  const f = await getFestival();
  const unique = [...new Set(users.map((u) => String(u._id || u)))];
  if (unique.length) await Notice.insertMany(unique.map((user) => ({ user, createdAt: f.clock, ...data })));
}
async function openEvent(id) {
  const event = await Event.findById(id), f = await getFestival();
  if (!event || !event.published) throw httpError(404, "Event not found.");
  if (eventState(event, f.clock) !== "Open") throw httpError(409, "Registration is not open for this event.");
  return event;
}
const blockers = async (entry) => {
  const out = [];
  for (const m of entry.members) if ((await used(m._id || m)) >= LIMIT) out.push(m._id || m);
  const ev = await Event.findById(entry.event);
  for (const c of await conflictsFor(entry.members.map((m) => m._id || m), ev)) out.push(c.userId);
  return [...new Set(out.map(String))];
};

// Closing times: waiting entries and invitations expire, waiting teams unlock, confirmations stand.
export async function processClosings() {
  const f = await getFestival();
  const closed = (await Event.find({ published: true, closingAt: { $lte: f.clock } })).map((e) => e._id);
  if (!closed.length) return;
  for (const w of await Entry.find({ event: { $in: closed }, status: "Waiting" })) {
    const updated = await Entry.findOneAndUpdate(
      { _id: w._id, status: "Waiting" },
      { $set: { status: "Expired", endedAt: f.clock } },
      { new: true },
    );
    if (!updated) continue;
    if (w.team) await Team.updateOne({ _id: w.team }, { locked: false });
    await audit("System", { _id: w.event, code: w.eventCode }, "expiry", { status: "Waiting" }, { status: "Expired", entry: String(w._id) });
    await notify(w.members, { action: "Waiting list expired", eventCode: w.eventCode, teamName: w.teamName, entryId: String(w._id) });
  }
  await Invitation.updateMany({ event: { $in: closed }, status: "Pending" }, { status: "Expired", resolvedAt: f.clock });
}

// Fill vacancies in open events: smallest capacity first, then code (text compare); queue order is division A,B,C then seq.
export async function settle() {
  const f = await getFestival();
  const events = (await Event.find({ published: true })).filter((e) => eventState(e, f.clock) === "Open");
  for (;;) {
    const picks = [];
    for (const e of events) {
      if ((await Entry.countDocuments({ event: e._id, status: "Confirmed" })) >= e.capacity) continue;
      const waiting = (await Entry.find({ event: e._id, status: "Waiting" })).sort(byQueue);
      for (const w of waiting) {
        if ((await blockers(w)).length) continue;
        picks.push({ e, w });
        break;
      }
    }
    if (!picks.length) return;
    picks.sort((a, b) => {
      const capDiff = a.e.capacity - b.e.capacity;
      if (capDiff !== 0) return capDiff;
      const codeDiff = a.e.code < b.e.code ? -1 : a.e.code > b.e.code ? 1 : 0;
      if (codeDiff !== 0) return codeDiff;
      const aDiv = rank(a.w.division), bDiv = rank(b.w.division);
      if (aDiv !== bDiv) return aDiv - bDiv;
      return a.w.seq - b.w.seq;
    });
    const { w } = picks[0];
    w.status = "Confirmed"; w.confirmedAt = f.clock; await w.save();
    await audit("System", picks[0].e, "allocation", { status: "Waiting" }, { status: "Confirmed", entry: String(w._id) });
    await notify(w.members, { action: "Promoted from waiting list", eventCode: w.eventCode, teamName: w.teamName, entryId: String(w._id) });
  }
}

async function submit(event, members, captain, team, transactionId) {
  const f = await getFestival();
  // Idempotency: if a transactionId is provided and already exists, return the existing entry
  if (transactionId) {
    const existing = await Entry.findOne({ transactionId });
    if (existing) {
      if (String(existing.event) === String(event._id) && String(existing.captain) === String(captain)) return existing;
      throw httpError(409, "This transaction ID was already used for a different operation.");
    }
  }
  if (await Entry.exists({ event: event._id, members: { $in: members }, status: { $in: ACTIVE } }))
    throw httpError(409, "An active entry already exists for this event.");
  let status = "Waiting";
  const confirmedForEvent = await Entry.countDocuments({ event: event._id, status: "Confirmed" });
  const isEventFull = confirmedForEvent >= event.capacity;
  if (!isEventFull) {
    for (const m of members)
      if ((await used(m)) >= LIMIT) throw httpError(409, "Request declined: a member has reached the limit of 3 confirmed entries.");
    const cf = await conflictsFor(members, event);
    if (cf.length) throw httpError(409, "Request declined: a member has a confirmed session that overlaps this event.");
    status = "Confirmed";
  }
  const last = await Entry.findOne().sort({ seq: -1 }), lead = await User.findById(captain);
  const entry = await Entry.create({
    event: event._id, eventCode: event.code, kind: team ? "team" : "workshop", team: team?._id, teamName: team?.name,
    captain, members, division: lead.division, status, seq: (last?.seq || 0) + 1, submittedAt: f.clock,
    confirmedAt: status === "Confirmed" ? f.clock : undefined,
    transactionId: transactionId,
  });
  await audit(lead, event, "allocation", null, { entry: String(entry._id), status });
  if (team) {
    team.locked = true; await team.save();
    await Invitation.updateMany({ team: team._id, status: "Pending" }, { status: "Expired", resolvedAt: f.clock });
  }
  await notify(members, { action: status === "Confirmed" ? "Entry confirmed" : "Added to waiting list", eventCode: event.code, teamName: team?.name, entryId: String(entry._id) });
  return entry;
}

const expireInvites = async (recipient, event, except) => {
  const f = await getFestival();
  await Invitation.updateMany({ recipient, event, status: "Pending", _id: { $ne: except } }, { status: "Expired", resolvedAt: f.clock });
};
const captainTeam = async (req) => {
  const team = await Team.findById(req.params.id);
  if (!team) throw httpError(404, "Team not found.");
  if (!same(team.captain, req.user._id)) throw httpError(403, "Only the captain can do this.");
  return team;
};
const unlockedTeam = async (team) => {
  const event = await openEvent(team.event);
  if (team.locked) throw httpError(409, "The roster is locked by an active entry.");
  return event;
};

// ---------- participant ----------
router.post("/entries", protect, allow("participant"), h(async (req, res) => {
  const transactionId = req.body.transactionId || undefined;
  const event = await openEvent(req.body.eventId);
  if (event.format !== "Workshop") throw httpError(409, "Competitions are entered by a team captain.");
  const entry = await submit(event, [req.user._id], req.user._id, null, transactionId);
  res.status(201).json({ entry, message: entry.status === "Confirmed" ? "Place confirmed." : "Added to the waiting list." });
}));

router.post("/teams", protect, allow("participant"), h(async (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name || name.length > 60) throw httpError(400, "Enter a team name of up to 60 characters.");
  const event = await openEvent(req.body.eventId);
  if (event.format !== "Competition") throw httpError(409, "Teams are formed for competitions only.");
  if (await Team.exists({ event: event._id, members: req.user._id })) throw httpError(409, "You already belong to a team in this competition.");
  const team = await Team.create({ name, event: event._id, eventCode: event.code, captain: req.user._id, members: [req.user._id] });
  await expireInvites(req.user._id, event._id);
  res.status(201).json({ team, message: "Team formed. You are the captain." });
}));

router.post("/teams/:id/invitations", protect, allow("participant"), h(async (req, res) => {
  const team = await captainTeam(req);
  await unlockedTeam(team);
  const email = String(req.body.email || "").trim().toLowerCase();
  const to = await User.findOne({ email, role: "participant" });
  if (!to) throw httpError(404, "No registered participant has that email.");
  if (team.members.some((m) => same(m, to._id))) throw httpError(409, "That participant is already on the team.");
  if (await Team.exists({ event: team.event, members: to._id })) throw httpError(409, "That participant already belongs to a team in this competition.");
  if (await Invitation.exists({ team: team._id, recipient: to._id, status: "Pending" })) throw httpError(409, "An invitation is already outstanding for this person.");
  const f = await getFestival();
  const invitation = await Invitation.create({ team: team._id, teamName: team.name, event: team.event, eventCode: team.eventCode, sender: req.user._id, recipient: to._id, createdAt: f.clock });
  await notify([to._id], { action: "Invitation received", eventCode: team.eventCode, teamName: team.name, actor: req.user.name });
  res.status(201).json({ invitation, message: "Invitation sent." });
}));
async function pendingInvite(req) {
  const inv = await Invitation.findById(req.params.id);
  if (!inv) throw httpError(404, "Invitation not found.");
  return inv;
}
const resolve = async (inv, status) => {
  const f = await getFestival();
  inv.status = status; inv.resolvedAt = f.clock; await inv.save();
};
router.post("/invitations/:id/revoke", protect, allow("participant"), h(async (req, res) => {
  const inv = await pendingInvite(req), team = await Team.findById(inv.team);
  if (!same(team.captain, req.user._id)) throw httpError(403, "Only the captain can revoke an invitation.");
  if (inv.status !== "Pending") throw httpError(409, "This invitation is no longer outstanding.");
  await resolve(inv, "Revoked");
  await notify([inv.recipient], { action: "Invitation revoked", eventCode: inv.eventCode, teamName: inv.teamName, actor: req.user.name });
  res.json({ message: "Invitation revoked." });
}));
router.post("/invitations/:id/decline", protect, allow("participant"), h(async (req, res) => {
  const inv = await pendingInvite(req);
  if (!same(inv.recipient, req.user._id)) throw httpError(403, "Only the recipient can respond to this invitation.");
  if (inv.status !== "Pending") throw httpError(409, "This invitation is no longer outstanding.");
  await resolve(inv, "Declined");
  const team = await Team.findById(inv.team);
  await notify([team.captain], { action: "Invitation declined", eventCode: inv.eventCode, teamName: inv.teamName, actor: req.user.name });
  res.json({ message: "Invitation declined." });
}));
router.post("/invitations/:id/accept", protect, allow("participant"), h(async (req, res) => {
  const inv = await pendingInvite(req);
  if (!same(inv.recipient, req.user._id)) throw httpError(403, "Only the recipient can respond to this invitation.");
  if (inv.status !== "Pending") throw httpError(409, "This invitation is no longer outstanding.");
  const team = await Team.findById(inv.team);
  await unlockedTeam(team);
  if (team.members.length >= 4) throw httpError(409, "The team already has 4 members.");
  if (await Team.exists({ event: team.event, members: req.user._id })) throw httpError(409, "You already belong to a team in this competition.");
  team.members.push(req.user._id); await team.save();
  await resolve(inv, "Accepted");
  await expireInvites(req.user._id, team.event, inv._id);
  await notify([team.captain], { action: "Invitation accepted", eventCode: inv.eventCode, teamName: inv.teamName, actor: req.user.name });
  res.json({ message: "You joined the team." });
}));

router.post("/teams/:id/leave", protect, allow("participant"), h(async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team || !team.members.some((m) => same(m, req.user._id))) throw httpError(403, "You are not a member of this team.");
  if (same(team.captain, req.user._id)) throw httpError(409, "Transfer leadership to another accepted member before leaving.");
  await unlockedTeam(team);
  team.members = team.members.filter((m) => !same(m, req.user._id)); await team.save();
  res.json({ message: "You left the team." });
}));
router.post("/teams/:id/transfer", protect, allow("participant"), h(async (req, res) => {
  const team = await captainTeam(req);
  await unlockedTeam(team);
  if (same(req.body.userId, req.user._id) || !team.members.some((m) => same(m, req.body.userId))) throw httpError(409, "Choose another accepted member.");
  team.captain = req.body.userId; await team.save();
  res.json({ message: "Leadership transferred." });
}));
router.post("/teams/:id/enter", protect, allow("participant"), h(async (req, res) => {
  const team = await captainTeam(req), event = await openEvent(team.event);
  if (team.members.length < 2 || team.members.length > 4) throw httpError(409, "A team entry needs 2 to 4 accepted members.");
  const transactionId = req.body.transactionId;
  const entry = await submit(event, team.members, req.user._id, team, transactionId);
  res.status(201).json({ entry, message: entry.status === "Confirmed" ? "Team confirmed." : "Team added to the waiting list." });
}));

router.post("/entries/:id/withdraw", protect, allow("participant", "organizer"), h(async (req, res) => {
  const entry = await Entry.findById(req.params.id);
  if (!entry) throw httpError(404, "Entry not found.");
  const event = await Event.findById(entry.event);
  const owner = req.user.role === "organizer" && same(event.owner, req.user._id);
  const entrant = req.user.role === "participant" && same(entry.captain, req.user._id);
  if (!owner && !entrant) throw httpError(403, "You cannot withdraw this entry.");
  if (!ACTIVE.includes(entry.status)) return res.json({ entry, message: "No change: the entry is already inactive." });
  const reason = String(req.body.reason || "").trim();
  if (owner && !reason) throw httpError(400, "A reason is required.");
  await openEvent(entry.event);
  const f = await getFestival();
  const verified = (await Payment.find({ entry: entry._id, status: "Verified" })).reduce((s, p) => s + p.amount, 0);
  const entitlement = owner ? verified : Math.floor((verified * 9 + 5) / 10);
  await Payment.updateMany({ entry: entry._id, status: "Pending" }, { status: "Void", decidedAt: f.clock, reason: "Entry withdrawn", cancelNote: "pending-at-withdrawal" });
  const before = { status: entry.status };
  Object.assign(entry, { status: "Withdrawn", endedAt: f.clock, withdrawnBy: req.user._id, reason: reason || undefined, refundRatio: owner ? 1 : 0.9, entitlement, voided: true });
  await entry.save();
  if (entry.team) await Team.updateOne({ _id: entry.team }, { locked: false });
  await audit(req.user, event, "allocation", before, { status: "Withdrawn", entry: String(entry._id), refundEntitlement: entitlement });
  await notify(entry.members, { action: "Entry withdrawn", eventCode: entry.eventCode, teamName: entry.teamName, entryId: String(entry._id), reason: [reason, entitlement ? `Refund entitlement PKR ${entitlement}` : ""].filter(Boolean).join(" · ") || undefined });
  await settle();
  res.json({ message: "Entry withdrawn." });
}));

router.get("/me", protect, allow("participant"), h(async (req, res) => {
  await processClosings();
  const u = req.user._id, f = await getFestival();
  const entries = await Entry.find({ members: u }).sort({ seq: -1 }).populate("members captain", names);
  const teams = await Team.find({ members: u }).populate("members captain", names);
  const invs = await Invitation.find({ $or: [{ recipient: u }, { sender: u }] }).sort({ _id: -1 }).populate("sender recipient", names);
  const events = [];
  for (const e of await Event.find({ published: true }).sort({ closingAt: 1, code: 1 })) {
    const occupancy = await Entry.countDocuments({ event: e._id, status: "Confirmed" });
    const mine = entries.find((x) => same(x.event, e._id));
    const team = teams.find((t) => same(t.event, e._id));
    events.push({ _id: e._id, code: e.code, title: e.title, format: e.format, fee: e.fee, capacity: e.capacity, openingAt: e.openingAt, closingAt: e.closingAt,
      state: eventState(e, f.clock), occupancy, vacancies: e.capacity - occupancy, queueSize: await Entry.countDocuments({ event: e._id, status: "Waiting" }),
      myStatus: mine?.status || "None", entryId: mine?._id, teamId: team?._id });
  }
  const teamViews = [];
  for (const t of teams) {
    const last = await Entry.findOne({ team: t._id }).sort({ seq: -1 });
    teamViews.push({ _id: t._id, name: t.name, eventCode: t.eventCode, locked: t.locked, captain: t.captain, members: t.members,
      isCaptain: same(t.captain._id, u), entryStatus: last?.status || "Not entered", entryId: ACTIVE.includes(last?.status) ? last._id : null,
      outstanding: await Invitation.find({ team: t._id, status: "Pending" }).populate("recipient", names) });
  }
  const usedNow = await used(u);
  res.json({ clock: f.clock, allowance: { used: usedNow, limit: LIMIT, remaining: LIMIT - usedNow }, events, entries, teams: teamViews,
    received: invs.filter((i) => same(i.recipient._id, u)), sent: invs.filter((i) => same(i.sender._id, u)) });
}));

router.get("/notices", protect, allow("participant"), h(async (req, res) => {
  const notices = await Notice.find({ user: req.user._id }).sort({ createdAt: -1, _id: -1 });
  res.json({ notices, unread: notices.filter((n) => !n.read).length });
}));
router.post("/notices/read-all", protect, allow("participant"), h(async (req, res) => {
  await Notice.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ message: "All notices marked as read." });
}));
router.post("/notices/:id/read", protect, allow("participant"), h(async (req, res) => {
  const n = await Notice.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { read: true });
  if (!n) throw httpError(404, "Notice not found.");
  res.json({ message: "Marked as read." });
}));

// ---------- organizer (own events only) ----------
router.get("/organizer/events", protect, allow("organizer"), h(async (req, res) => {
  await processClosings();
  const f = await getFestival();
  const events = await Event.find({ owner: req.user._id, published: true }).sort({ closingAt: 1, code: 1 });
  res.json({ events: events.map((e) => ({ _id: e._id, code: e.code, title: e.title, state: eventState(e, f.clock), blockedBy: [] })) });
}));
router.get("/organizer/events/:id", protect, allow("organizer"), h(async (req, res) => {
  await processClosings();
  const event = await Event.findById(req.params.id), f = await getFestival();
  if (!event) throw httpError(404, "Event not found.");
  if (!same(event.owner, req.user._id)) throw httpError(403, "You can inspect only your own events.");
  const all = await Entry.find({ event: event._id }).sort({ seq: 1 }).populate("members captain", names);
  const rows = [];
  for (const e of all) {
    const blocking = e.status === "Waiting" ? (await blockers(e)).map(String) : [];
    rows.push({ ...e.toObject(), blockedBy: e.members.filter((m) => blocking.includes(String(m._id))).map((m) => m.name) });
  }
  const confirmed = rows.filter((r) => r.status === "Confirmed").length;
  const claims = rows.filter((r) => r.status === "Waiting").sort(byQueue);
  res.json({ event: { code: event.code, title: event.title, state: eventState(event, f.clock), capacity: event.capacity },
    occupancy: confirmed, vacancies: event.capacity - confirmed, queueSize: claims.length, claims, entries: rows });
}));

export default router;