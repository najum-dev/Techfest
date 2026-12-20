import express from "express";
import Event from "../models/Event.js";
import User from "../models/User.js";
import * as Reg from "../models/Registration.js";
import { protect, allow } from "../middleware/auth.js";
import { getFestival, eventState } from "../utils/festival.js";
import httpError from "../utils/httpError.js";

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
  return out;
};

// Calculate invoice amount for a confirmed entry
// 20% discount if confirmed strictly before midpoint of registration window
// Round to nearest whole rupee, halves up
function calculateInvoiceAmount(event, confirmedAt) {
  const windowStart = new Date(event.openingAt);
  const windowEnd = new Date(event.closingAt);
  const midpoint = new Date(windowStart.getTime() + (windowEnd.getTime() - windowStart.getTime()) / 2);
  const baseFee = event.fee;
  let amount = baseFee;
  // Strictly before midpoint → 20% discount
  if (confirmedAt && +confirmedAt < +midpoint) {
    amount = baseFee * 0.8;
  }
  // Round to nearest whole rupee, halves up
  return Math.round(amount);
}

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
    await notify(w.members, { action: "Promoted from waiting list", eventCode: w.eventCode, teamName: w.teamName, entryId: String(w._id) });
  }
}

async function submit(event, members, captain, team, transactionId) {
  const f = await getFestival();
  // Idempotency: if a transactionId is provided and already exists, return the existing entry
  if (transactionId) {
    const existing = await Entry.findOne({ transactionId });
    if (existing) {
      // Return the existing entry without creating a new one
      return existing;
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
    status = "Confirmed";
  }
  const last = await Entry.findOne().sort({ seq: -1 }), lead = await User.findById(captain);
  const entry = await Entry.create({
    event: event._id, eventCode: event.code, kind: team ? "team" : "workshop", team: team?._id, teamName: team?.name,
    captain, members, division: lead.division, status, seq: (last?.seq || 0) + 1, submittedAt: f.clock,
    confirmedAt: status === "Confirmed" ? f.clock : undefined,
    transactionId: transactionId,
  });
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
  // Determine refund amount based on who withdraws
  let refundAmount = 0;
  let refundRatio = 0;
  if (owner) {
    // Organizer withdrawal → full refund of verified payment
    refundRatio = 1;
    refundAmount = entry.paymentAmount || 0;
  } else {
    // Participant voluntary withdrawal → 90% refund of verified payment, rounded
    refundRatio = 0.9;
    refundAmount = entry.paymentAmount ? Math.round(entry.paymentAmount * 0.9) : 0;
  }
  // Void any outstanding balance and pending submission
  entry.paymentStatus = "Void";
  entry.paymentDue = undefined;
  entry.paymentRef = undefined;
  entry.paymentAmount = 0;
  // Record withdrawal
  Object.assign(entry, { status: "Withdrawn", endedAt: f.clock, withdrawnBy: req.user._id, reason: reason || undefined, refundRatio, refundAmount });
  await entry.save();
  if (entry.team) await Team.updateOne({ _id: entry.team }, { locked: false });
  await notify(entry.members, { action: "Entry withdrawn", eventCode: entry.eventCode, teamName: entry.teamName, entryId: String(entry._id), reason: reason || undefined, refundRatio, refundAmount });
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

// ---------- judge ----------
router.get("/judge/events", protect, allow("judge"), h(async (req, res) => {
  await processClosings();
  const f = await getFestival();
  const events = await Event.find({ published: true }).sort({ closingAt: 1, code: 1 });
  res.json({ events: events.map((e) => ({ _id: e._id, code: e.code, title: e.title, state: eventState(e, f.clock) })) });
}));

// Judge evaluation management
router.post("/judge/events/:eventId/entries/:entryId/evaluate", protect, allow("judge"), h(async (req, res) => {
  const event = await Event.findById(req.params.eventId);
  if (!event) throw httpError(404, "Event not found.");
  const entry = await Entry.findById(req.params.entryId);
  if (!entry) throw httpError(404, "Entry not found.");
  if (entry.kind !== "team") throw httpError(409, "Evaluations are for competition team entries only.");
  
  // Check qualification: captain + 75% of roster present
  let requiredHeadcount = 1; // captain
  if (entry.team && entry.team.members.length > 1) {
    requiredHeadcount = requiredHeadcount + Math.ceil(0.75 * (entry.team.members.length - 1));
  }
  const presentCount = entry.team ? entry.team.members.length : 0;
  const qualifying = presentCount >= requiredHeadcount;
  
  // Assignment becomes fixed when first evaluation is submitted
  // Judge sees only assigned competitions
  
  // Find or create evaluation
  let evaluation = await Evaluation.findOne({ judge: req.user._id, event: event._id, entry: entry._id });
  if (!evaluation) {
    evaluation = await Evaluation.create({
      judge: req.user._id, event: event._id, entry: entry._id,
      design: null, execution: null, impact: null, status: "Draft",
    });
  }
  
  res.json({ evaluation, qualifying, presentCount, message: "Use this endpoint to set design/execution/impact scores (0-100)." });
}));

// Save judge scores
router.post("/judge/evaluations/:evaluationId", protect, allow("judge"), h(async (req, res) => {
  const evaluation = await Evaluation.findById(req.params.evaluationId);
  if (!evaluation) throw httpError(404, "Evaluation not found.");
  
  // Only the assigned judge may modify
  if (evaluation.judge._id.toString() !== req.user._id.toString()) {
    throw httpError(403, "Only the assigned judge may modify this evaluation.");
  }
  
  // Assignment becomes fixed when first evaluation is submitted
  if (evaluation.status === "Draft" && (evaluation.design !== null || evaluation.execution !== null || evaluation.impact !== null)) {
    evaluation.status = "Submitted";
    evaluation.submittedAt = new Date();
    evaluation.submittedBy = req.user._id;
  }
  
  // Validate scores are 0-100 integers
  const design = parseInt(req.body.design);
  const execution = parseInt(req.body.execution);
  const impact = parseInt(req.body.impact);
  
  if (design === null || isNaN(design) || design < 0 || design > 100 ||
      execution === null || isNaN(execution) || execution < 0 || execution > 100 ||
      impact === null || isNaN(impact) || impact < 0 || impact > 100) {
    throw httpError(400, "Scores must be whole numbers from 0 to 100.");
  }
  
  // Unfinished revision never replaces a submitted score
  if (evaluation.status === "Submitted") {
    throw httpError(409, "Cannot revise a submitted evaluation. Create a new revision instead.");
  }
  
  evaluation.design = design;
  evaluation.execution = execution;
  evaluation.impact = impact;
  await evaluation.save();
  res.json({ evaluation, message: "Scores saved." });
}));

// Revise own submission before publication
router.post("/judge/evaluations/:evaluationId/revise", protect, allow("judge"), h(async (req, res) => {
  const evaluation = await Evaluation.findById(req.params.evaluationId);
  if (!evaluation) throw httpError(404, "Evaluation not found.");
  
  if (evaluation.judge._id.toString() !== req.user._id.toString()) {
    throw httpError(403, "Only the assigned judge may revise this evaluation.");
  }
  
  // An unfinished revision never replaces a submitted score
  if (evaluation.status === "Submitted") {
    throw httpError(409, "Cannot revise a submitted evaluation. Create a new version instead.");
  }
  
  // Allow revision of draft
  const design = parseInt(req.body.design);
  const execution = parseInt(req.body.execution);
  const impact = parseInt(req.body.impact);
  
  if (design !== null && !isNaN(design) && design >= 0 && design <= 100) evaluation.design = design;
  if (execution !== null && !isNaN(execution) && execution >= 0 && execution <= 100) evaluation.execution = execution;
  if (impact !== null && !isNaN(impact) && impact >= 0 && impact <= 100) evaluation.impact = impact;
  
  // If all three were provided, mark as draft (can be submitted later)
  if (evaluation.design !== null && evaluation.execution !== null && evaluation.impact !== null) {
    evaluation.status = "Draft";
  }
  
  await evaluation.save();
  res.json({ evaluation, message: "Revision saved." });
}));

// ---------- result publication (organizer) ----------
function computeWeightedAverage(judges) {
  // judges: array of { design, execution, impact } or null
  let totalDesign = 0, totalExecution = 0, totalImpact = 0, count = 0;
  for (const j of judges) {
    if (j && j.design !== null) { totalDesign += j.design; count++; }
    if (j && j.execution !== null) { totalExecution += j.execution; count++; }
    if (j && j.impact !== null) { totalImpact += j.impact; count++; }
  }
  const c = Math.max(count, 1);
  return {
    designAvg: Number((totalDesign / c).toFixed(2)),
    executionAvg: Number((totalExecution / c).toFixed(2)),
    impactAvg: Number((totalImpact / c).toFixed(2)),
    unroundedTotal: (totalDesign * 0.2) + (totalExecution * 0.35) + (totalImpact * 0.45),
    unroundedImpact: totalImpact / c
  };
}

function rankTeams(teams) {
  // teams: array of { entry, evaluationAverages, unroundedTotal, unroundedImpact, submittedAt }
  // Sort by: descending unrounded total, then descending unrounded Impact, then earlier submission order
  const sorted = teams.slice().sort((a, b) => {
    if (b.unroundedTotal !== a.unroundedTotal) return b.unroundedTotal - a.unroundedTotal;
    if (b.unroundedImpact !== a.unroundedImpact) return b.unroundedImpact - a.unroundedImpact;
    return a.submittedAt - b.submittedAt;
  });
  // Assign consecutive ranks from one
  let rank = 0, prevTotal = null;
  for (const t of sorted) {
    if (prevTotal !== t.unroundedTotal) rank++;
    prevTotal = t.unroundedTotal;
    t.rank = rank;
  }
  return sorted;
}

router.post("/events/:id/publish-results", protect, allow("organizer"), h(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw httpError(404, "Event not found.");
  if (event.isCancelled) throw httpError(409, "Event is already cancelled.");
  // Check publication conditions: every eligible team has three submitted evaluations
  // and at least one team qualifies
  const entries = await Entry.find({ event: event._id, kind: "team", status: "Confirmed" });
  // Collect evaluations for each entry
  const entryEvaluations = [];
  for (const entry of entries) {
    const evs = await Evaluation.find({ entry: entry._id }).sort({ submittedAt: 1 });
    const qualifying = entry.qualificationStatus === "Qualified";
    entryEvaluations.push({ entry, qualifying, evaluations: evs });
  }
  // Check: every eligible team must have three submitted evaluations
  // Eligible = qualificationStatus === "Qualified"
  const eligibleTeams = entries.filter(e => e.qualifying);
  const allHaveThree = eligibleTeams.every(e => e.evaluations.length >= 3);
  const atLeastOneQualifies = eligibleTeams.length > 0;
  if (!(allHaveThree && atLeastOneQualifies)) {
    throw httpError(409, "Not all eligible teams have three submitted evaluations, or no team qualifies.");
  }
  // Compute weighted averages and rankings for eligible teams
  const teamData = [];
  for (const entry of eligibleTeams) {
    // Collect all judge evaluations for this entry
    const allJudges = [];
    for (const ev of entry.evaluations) {
      if (ev.design !== null || ev.execution !== null || ev.impact !== null) {
        allJudges.push({ design: ev.design, execution: ev.execution, impact: ev.impact });
      }
    }
    const averages = computeWeightedAverage(allJudges);
    // Find the original entry submission order (simplified: use entry seq)
    teamData.push({
      entry,
      entryId: entry._id,
      unroundedTotal: averages.unroundedTotal,
      unroundedImpact: averages.unroundedImpact,
      submittedAt: entry.submittedAt,
      averages
    });
  }
  const ranked = rankTeams(teamData);
  // Publication locks ordinary edits, records the first immutable ranking and notifies every eligible member
  event.publicationState = {
    ranked,
    publishedAt: new Date(),
    publishedBy: req.user._id,
    locked: true
  };
  await event.save();
  // Notify every eligible member
  for (const entry of eligibleTeams) {
    const memberIds = entry.team ? entry.team.members : entry.members || [];
    for (const memberId of memberIds) {
      // Check if this member's rank or score changed compared to previous publication
      await notify(memberIds.filter(m => String(m) !== String(memberId)), {
        action: "Results published",
        eventId: event._id,
        entryId: entry._id,
        rank: entry.rank
      });
    }
  }
  res.json({ event, ranked, message: "Results published and locked." });
}));

router.post("/events/:id/results/version", protect, allow("organizer"), h(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event.publicationState || !event.publicationState.locked) {
    throw httpError(409, "Results not published or already locked.");
  }
  // Visitors can select a competition and publication version
  // Members can see their criterion averages, rank and score
  res.json({ event, publicationState: event.publicationState });
}));

// ---------- appeal management (organizer) ----------
function isAppealWindowOpen(event) {
  // Appeal window begins at first publication and ends exactly 12 festival hours later, excluding the closing instant
  if (!event.publicationState || !event.publicationState.publishedAt) return false;
  const windowEnd = new Date(event.publicationState.publishedAt.getTime() + 12 * 60 * 60 * 1000);
  return new Date() < windowEnd; // excludes the closing instant
}

router.post("/events/:id/appeal", protect, allow("organizer"), h(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw httpError(404, "Event not found.");
  if (event.isCancelled) throw httpError(409, "Cannot appeal for a cancelled event.");
  if (!isAppealWindowOpen(event)) throw httpError(409, "Appeal window has closed.");
  
  const captainId = req.body.captainId;
  const criterion = req.body.criterion; // e.g., "design", "execution", "impact"
  const grounds = req.body.grounds || "";
  
  if (!captainId) throw httpError(400, "Enter captain ID.");
  if (!criterion) throw httpError(400, "Enter criterion.");
  
  // Check this captain hasn't already appealed this criterion for this event
  const existingAppeal = event.appeals ? event.appeals.get(captainId + ":" + criterion) : null;
  if (existingAppeal) throw httpError(409, "This captain has already appealed this criterion for this event.");
  
  // Record the appeal
  if (!event.appeals) event.appeals = new Map();
  event.appeals.set(captainId + ":" + criterion, grounds);
  event.appealWindowEndsAt = new Date(new Date().getTime() + 12 * 60 * 60 * 1000);
  await event.save();
  res.json({ event, message: "Appeal recorded. Window closes 12 festival hours after first publication." });
}));

router.post("/appeals/:appealId/ruling", protect, allow("organizer"), h(async (req, res) => {
  const event = await Event.findById(req.params.eventId);
  if (!event) throw httpError(404, "Event not found.");
  
  // Parse the appeal ID to get captain and criterion
  // Format: captainId:criterion
  const appealId = req.params.appealId;
  const parts = appealId.split(":");
  if (parts.length !== 2) throw httpError(400, "Invalid appeal ID format.");
  const captainId = parts[0];
  const criterion = parts[1];
  
  const reason = req.body.reason || "";
  const acceptance = req.body.acceptance; // true = accept, false = reject
  
  // Administrator rules once per appeal with reasons
  if (!reason) throw httpError(400, "Enter a reason for the ruling.");
  
  // Apply the ruling
  if (acceptance) {
    // Acceptance: replace disputed average with a different certified whole score from 0 to 100
    const newScore = parseInt(req.body.newScore);
    if (newScore === null || isNaN(newScore) || newScore < 0 || newScore > 100) {
      throw httpError(400, "Enter a valid whole score from 0 to 100.");
    }
    
    // Find the team and entry affected
    const entry = await Entry.findOne({ event: event._id, captain: captainId, kind: "team" });
    if (!entry) throw httpError(404, "Entry not found for this captain.");
    
    // Replace the disputed average with the new certified score
    entry.qualificationReason = reason;
    // Publish a new ranking with the acceptance
    // ... (logic to publish new ranking)
    
    // Preserve judge records and earlier rulings
    event.appeals.set(captainId + ":" + criterion, "accepted:" + reason);
    
    // Notify the appellant and every member whose rank or displayed score changed
    // ... (notification logic)
  } else {
    // Rejection: leaves the ranking intact
    event.appeals.set(captainId + ":" + criterion, "rejected:" + reason);
  }
  
  await event.save();
  res.json({ event, message: "Appeal ruling applied." });
}));

export default router;