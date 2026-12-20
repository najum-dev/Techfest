import express from "express";
import Event from "../models/Event.js";
import User from "../models/User.js";
import { Entry, Team, Invitation, Notice } from "../models/Registration.js";
import { Venue, Payment, Refund, Draft, Score, Publication, Appeal, Audit } from "../models/Program.js";
import { protect, allow, optionalAuth } from "../middleware/auth.js";
import { getFestival, eventState } from "../utils/festival.js";
import httpError from "../utils/httpError.js";
import { settle } from "./registration.js";
import { audit, conflictsFor, overlap, need, statement } from "../utils/program.js";

const router = express.Router();
const h = (fn) => (req, res, next) => fn(req, res).catch((e) => next(e.code === 11000 ? httpError(409, "Duplicate value: that record already exists.") : e));
const same = (a, b) => String(a) === String(b);
const ids = (list) => list.map((x) => x._id || x);
const CRIT = ["design", "execution", "impact"];
const whole = (n) => Number.isInteger(n) && n >= 0 && n <= 100;
async function notify(users, data) {
  const f = await getFestival(), u = [...new Set(users.map((x) => String(x._id || x)))];
  if (u.length) await Notice.insertMany(u.map((user) => ({ user, createdAt: f.clock, ...data })));
}
async function own(req, id) {
  const e = await Event.findById(id);
  if (!e) throw httpError(404, "Event not found.");
  if (!same(e.owner, req.user._id)) throw httpError(403, "You can manage only your own events.");
  return e;
}
const hhmm = (s) => (/^([01]\d|2[0-3]):(00|30)$/.test(String(s)) ? String(s) : null);
const days = (f) => [0, 1, 2].map((i) => new Date(+new Date(f.firstDate + "T00:00:00Z") + i * 864e5).toISOString().slice(0, 10));
const stored = (e) => ({ venue: e.venue, day: e.day, startTime: e.startTime, endTime: e.endTime, version: e.version });
const members = async (eventId, status = "Confirmed") => (await Entry.find({ event: eventId, status })).flatMap((x) => x.members);

// ---------- venues ----------
router.get("/venues", h(async (req, res) => res.json({ venues: await Venue.find().sort({ code: 1 }) })));
router.post("/venues", protect, allow("admin"), h(async (req, res) => {
  const code = String(req.body.code || "").trim().toUpperCase(), name = String(req.body.name || "").trim(), seats = Number(req.body.seats);
  if (!/^[A-Z0-9]+$/.test(code)) throw httpError(400, "Venue code must contain uppercase letters and digits only.");
  if (!name) throw httpError(400, "Enter a venue name.");
  if (!Number.isInteger(seats) || seats < 1) throw httpError(400, "Seats must be a positive whole number.");
  if (await Venue.exists({ code })) throw httpError(409, "Venue code already exists.");
  const venue = await Venue.create({ code, name, seats });
  await audit(req.user, null, "venue", null, { code, name, seats });
  res.status(201).json({ venue, message: "Venue created." });
}));
router.put("/venues/:id", protect, allow("admin"), h(async (req, res) => {
  const v = await Venue.findById(req.params.id);
  if (!v) throw httpError(404, "Venue not found.");
  const name = String(req.body.name ?? v.name).trim(), seats = Number(req.body.seats ?? v.seats);
  if (!name) throw httpError(400, "Enter a venue name.");
  if (!Number.isInteger(seats) || seats < 1) throw httpError(400, "Seats must be a positive whole number.");
  const bad = (await Event.find({ venueId: v._id, scheduled: true, isCancelled: false })).filter((e) => need(e) > seats);
  if (bad.length) throw httpError(409, `Reduction rejected: existing allocations need more seats (${bad.map((e) => `${e.code} needs ${need(e)}`).join(", ")}).`);
  const before = { name: v.name, seats: v.seats };
  Object.assign(v, { name, seats }); await v.save();
  await Event.updateMany({ venueId: v._id }, { venueName: name });
  await audit(req.user, null, "venue", before, { name, seats });
  res.json({ venue: v, message: "Venue saved." });
}));

// ---------- public program ----------
router.get("/schedule", h(async (req, res) => {
  const f = await getFestival(), out = [];
  for (const e of await Event.find({ $or: [{ published: true }, { isCancelled: true }] }).sort({ startAt: 1, code: 1 })) {
    if (!e.published && !e.isCancelled) continue;
    const occ = await Entry.countDocuments({ event: e._id, status: "Confirmed" });
    out.push({ _id: e._id, code: e.code, title: e.title, format: e.format, state: eventState(e, f.clock), capacity: e.capacity, remaining: e.isCancelled ? 0 : Math.max(0, e.capacity - occ),
      scheduled: e.scheduled, day: e.day, startTime: e.startTime, endTime: e.endTime, venueCode: e.venue, venueName: e.venueName, cancelled: e.isCancelled, cancellation: e.isCancelled ? { reason: e.cancellationReason, at: e.cancellationAt, session: e.cancelledSession } : undefined });
  }
  res.json({ days: days(f), events: out, venues: await Venue.find().sort({ code: 1 }) });
}));

// ---------- organizer: scheduling ----------
router.get("/events/:id/allocation", protect, allow("organizer", "admin"), h(async (req, res) => {
  const e = req.user.role === "admin" ? await Event.findById(req.params.id) : await own(req, req.params.id);
  if (!e) throw httpError(404, "Event not found.");
  const f = await getFestival();
  res.json({ event: { _id: e._id, code: e.code, title: e.title, format: e.format, capacity: e.capacity, state: eventState(e, f.clock), closingAt: e.closingAt, cancelled: e.isCancelled },
    allocation: { scheduled: e.scheduled, venueId: e.venueId, venue: e.venue, venueName: e.venueName, day: e.day, startTime: e.startTime, endTime: e.endTime, version: e.version },
    judges: await User.find({ _id: { $in: e.judges } }).select("name email"), judgesLocked: e.judgesLocked, attendanceOpen: e.attendanceOpen, attendanceFinal: e.attendanceFinal,
    resultsPublished: e.resultsPublished, days: days(f), seatsNeeded: need(e) });
}));
router.get("/judges", protect, allow("organizer", "admin"), h(async (req, res) => res.json({ judges: await User.find({ role: "judge" }).select("name email").sort({ name: 1 }) })));
router.put("/events/:id/schedule", protect, allow("organizer"), h(async (req, res) => {
  const e = await own(req, req.params.id), f = await getFestival();
  if (e.isCancelled) throw httpError(409, "A cancelled event cannot be scheduled.");
  if (e.attendanceOpen) throw httpError(409, "Attendance is open: the venue and session are fixed.");
  const v = await Venue.findById(req.body.venueId);
  if (!v) throw httpError(400, "Choose a venue.");
  const day = String(req.body.day || ""), st = hhmm(req.body.startTime), en = hhmm(req.body.endTime);
  if (!days(f).includes(day)) throw httpError(400, "Choose one of the three festival days.");
  if (!st || !en) throw httpError(400, "Times must be on the hour or half hour.");
  if (st < "09:00" || en > "18:00") throw httpError(400, "Sessions must fall between 09:00 and 18:00.");
  if (en <= st) throw httpError(400, "The session must have a positive duration.");
  if (e.scheduled && same(e.venueId, v._id) && e.day === day && e.startTime === st && e.endTime === en) return res.json({ message: "No change: the session already has this allocation.", version: e.version });
  if (Number(req.body.version) !== e.version) throw httpError(409, `Obsolete version: the session is now at version ${e.version}. Reload the current allocation.`);
  if (need(e) > v.seats) throw httpError(409, `Venue ${v.code} has ${v.seats} seats but this event needs ${need(e)}.`);
  const next = { _id: e._id, scheduled: true, isCancelled: false, startAt: new Date(`${day}T${st}:00+05:00`), endAt: new Date(`${day}T${en}:00+05:00`) };
  const conflicts = [];
  for (const o of await Event.find({ venueId: v._id, scheduled: true, isCancelled: false, _id: { $ne: e._id } }))
    if (overlap(o, next)) conflicts.push({ type: "venue", eventCode: o.code, title: o.title, time: `${o.day} ${o.startTime}-${o.endTime}` });
  const roster = ids(await members(e._id)), people = await User.find({ _id: { $in: roster } }).select("name");
  for (const c of await conflictsFor(roster, next)) conflicts.push({ type: "participant", name: people.find((p) => same(p._id, c.userId))?.name, entryId: c.entryId, eventCode: c.eventCode });
  for (const j of await User.find({ _id: { $in: e.judges } }))
    for (const o of await Event.find({ judges: j._id, scheduled: true, isCancelled: false, _id: { $ne: e._id } }))
      if (overlap(o, next)) conflicts.push({ type: "judge", name: j.name, eventCode: o.code });
  if (conflicts.length) return res.status(409).json({ message: "Move rejected: it conflicts with existing commitments. The original program is unchanged.", conflicts });
  const before = stored(e), first = !e.scheduled;
  const r = await Event.updateOne({ _id: e._id, version: e.version }, { $set: { venueId: v._id, venue: v.code, venueName: v.name, day, startTime: st, endTime: en, startAt: next.startAt, endAt: next.endAt, scheduled: true }, $inc: { version: 1 } });
  if (!r.modifiedCount) throw httpError(409, "Obsolete version: the session changed. Reload the current allocation.");
  await notify(roster, { action: first ? "Event scheduled" : "Session moved", eventCode: e.code, reason: `${v.code} · ${day} ${st}-${en}` });
  await audit(req.user, e, "allocation", before, { venue: v.code, day, startTime: st, endTime: en, version: e.version + 1 });
  await settle();
  res.json({ message: first ? "Event scheduled." : "Session moved.", version: e.version + 1 });
}));
router.put("/events/:id/judges", protect, allow("organizer"), h(async (req, res) => {
  const e = await own(req, req.params.id), list = [...new Set((req.body.judgeIds || []).map(String))];
  if (e.isCancelled) throw httpError(409, "A cancelled event cannot be changed.");
  if (e.format !== "Competition") throw httpError(409, "Judges are assigned to competitions only.");
  if (!e.scheduled) throw httpError(409, "Schedule the competition before assigning judges.");
  if (e.judgesLocked) throw httpError(409, "Judge assignments are fixed after the first evaluation.");
  if (list.length !== 3) throw httpError(400, "Select exactly three distinct judges.");
  const js = await User.find({ _id: { $in: list }, role: "judge" });
  if (js.length !== 3) throw httpError(400, "Every selected user must be a judge.");
  const conflicts = [];
  for (const j of js) for (const o of await Event.find({ judges: j._id, scheduled: true, isCancelled: false, _id: { $ne: e._id } }))
    if (overlap(o, e)) conflicts.push({ type: "judge", name: j.name, eventCode: o.code });
  if (conflicts.length) return res.status(409).json({ message: "Assignment rejected: a judge is booked for an overlapping session.", conflicts });
  const before = { judges: e.judges.map(String) };
  e.judges = ids(js); await e.save();
  await audit(req.user, e, "allocation", before, { judges: js.map((j) => j.name) });
  res.json({ message: "Judges assigned." });
}));

// ---------- attendance ----------
const settledEntry = async (en, e) => (await statement(en, e)).settled;
router.post("/events/:id/attendance/open", protect, allow("organizer"), h(async (req, res) => {
  const e = await own(req, req.params.id), f = await getFestival();
  if (e.attendanceOpen) return res.json({ message: "No change: attendance is already open." });
  if (e.isCancelled || !e.scheduled) throw httpError(409, "Only a scheduled, active event can open attendance.");
  if (+f.clock < +e.closingAt) throw httpError(409, "Attendance opens only after registration closes.");
  e.attendanceOpen = true; e.attendanceOpenedAt = f.clock; await e.save();
  await audit(req.user, e, "attendance", { open: false }, { open: true });
  res.json({ message: "Attendance opened. Venue, session and roster are fixed." });
}));
router.get("/events/:id/attendance", protect, allow("organizer"), h(async (req, res) => {
  const e = await own(req, req.params.id), rows = [];
  for (const en of await Entry.find({ event: e._id, status: "Confirmed" }).sort({ seq: 1 }).populate("members captain", "name email")) {
    rows.push({ entryId: en._id, teamName: en.teamName, captain: en.captain?.name, settled: await settledEntry(en, e), qualification: en.qualificationStatus, reason: en.qualificationReason,
      members: en.members.map((m) => ({ id: m._id, name: m.name, present: en.attendance.find((a) => same(a.user, m._id))?.present ?? null })) });
  }
  res.json({ open: e.attendanceOpen, final: e.attendanceFinal, entries: rows });
}));
router.post("/events/:id/attendance/mark", protect, allow("organizer"), h(async (req, res) => {
  const e = await own(req, req.params.id);
  if (!e.attendanceOpen) throw httpError(409, "Attendance is not open.");
  if (e.attendanceFinal) throw httpError(409, "Final attendance cannot be revised.");
  const en = await Entry.findOne({ _id: req.body.entryId, event: e._id, status: "Confirmed" });
  if (!en || !en.members.some((m) => same(m, req.body.userId))) throw httpError(404, "Confirmed entry member not found.");
  if (typeof req.body.present !== "boolean") throw httpError(400, "Mark the member present or absent.");
  if (req.body.present && !(await settledEntry(en, e))) throw httpError(409, "Only members of fully settled entries may be marked present.");
  en.attendance = en.attendance.filter((a) => !same(a.user, req.body.userId)).concat([{ user: req.body.userId, present: req.body.present }]);
  await en.save();
  res.json({ message: "Decision recorded." });
}));
router.post("/events/:id/attendance/final", protect, allow("organizer"), h(async (req, res) => {
  const e = await own(req, req.params.id), f = await getFestival();
  if (e.attendanceFinal) return res.json({ message: "No change: attendance is already final." });
  if (!e.attendanceOpen) throw httpError(409, "Attendance is not open.");
  const entries = await Entry.find({ event: e._id, status: "Confirmed" });
  const missing = entries.reduce((s, en) => s + en.members.filter((m) => !en.attendance.some((a) => same(a.user, m))).length, 0);
  if (missing) throw httpError(409, `${missing} confirmed member(s) still need a present or absent decision.`);
  for (const en of entries.filter((x) => x.kind === "team")) {
    const pres = en.attendance.filter((a) => a.present).length, capt = en.attendance.find((a) => same(a.user, en.captain))?.present, req75 = Math.ceil(0.75 * en.members.length);
    en.qualificationStatus = capt && pres >= req75 ? "Qualified" : "Excluded";
    en.qualificationReason = en.qualificationStatus === "Excluded" ? (!capt ? "The captain was absent." : `Only ${pres} of ${en.members.length} members were present; ${req75} required.`) : undefined;
    await en.save();
    if (en.qualificationStatus === "Excluded") await notify(en.members, { action: "Excluded from ranking", eventCode: e.code, teamName: en.teamName, entryId: String(en._id), reason: en.qualificationReason });
  }
  e.attendanceFinal = true; e.attendanceFinalAt = f.clock; await e.save();
  await audit(req.user, e, "attendance", { final: false }, { final: true });
  res.json({ message: "Attendance is final." });
}));

// ---------- payments and statements ----------
router.get("/statements", protect, allow("participant"), h(async (req, res) => {
  const out = [];
  for (const en of await Entry.find({ members: req.user._id }).sort({ seq: -1 })) out.push(await statement(en, await Event.findById(en.event)));
  res.json({ statements: out });
}));
router.post("/entries/:id/pay", protect, allow("participant"), h(async (req, res) => {
  const en = await Entry.findById(req.params.id);
  if (!en || !en.members.some((m) => same(m, req.user._id))) throw httpError(404, "Entry not found.");
  if (!same(en.captain, req.user._id)) throw httpError(403, "Only the workshop entrant or the recorded captain can pay.");
  const ev = await Event.findById(en.event), st = await statement(en, ev), f = await getFestival();
  const rf = String(req.body.reference || "").trim(), key = rf.toLowerCase();
  if (!rf) throw httpError(400, "Enter a payment reference.");
  const prior = await Payment.findOne({ refKey: key });
  if (prior) {
    if (same(prior.entry, en._id) && prior.status === "Pending") return res.json({ payment: prior, message: "No change: this payment is already pending." });
    throw httpError(409, "This reference was already used. Submit a fresh reference.");
  }
  if (await Refund.exists({ txKey: key })) throw httpError(409, "This reference was already used as a transaction ID.");
  if (en.status !== "Confirmed" || en.voided) throw httpError(409, "Only a confirmed entry can be paid.");
  if (st.settled) throw httpError(409, "This invoice is already settled.");
  if (st.pending) throw httpError(409, "A payment is already pending for this entry.");
  const payment = await Payment.create({ entry: en._id, event: en.event, ref: rf, refKey: key, amount: st.balance, status: "Pending", submittedBy: req.user._id, submittedAt: f.clock });
  await audit(req.user, ev, "payment", null, { entry: String(en._id), ref: rf, amount: st.balance, status: "Pending" });
  res.status(201).json({ payment, message: "Simulated payment submitted for verification." });
}));
router.get("/payments", protect, allow("admin"), h(async (req, res) => {
  const q = req.query.status ? { status: req.query.status } : {}, out = [];
  for (const p of await Payment.find(q).sort({ _id: -1 }).limit(200)) {
    const en = await Entry.findById(p.entry).populate("captain", "name");
    out.push({ id: p._id, entryId: p.entry, eventCode: en?.eventCode, payer: en?.captain?.name, ref: p.ref, amount: p.amount, status: p.status, reason: p.reason, note: p.cancelNote, at: p.submittedAt });
  }
  res.json({ payments: out });
}));
async function decide(req, res, status) {
  const p = await Payment.findById(req.params.id);
  if (!p) throw httpError(404, "Payment not found.");
  if (p.status !== "Pending") throw httpError(409, `This payment is already ${p.status.toLowerCase()}.`);
  const reason = String(req.body.reason || "").trim();
  if (status === "Rejected" && !reason) throw httpError(400, "A reason is required to reject a payment.");
  const f = await getFestival(), en = await Entry.findById(p.entry), ev = await Event.findById(p.event);
  Object.assign(p, { status, reason: reason || undefined, decidedAt: f.clock, decidedBy: req.user._id }); await p.save();
  await audit(req.user, ev, "payment", { status: "Pending", ref: p.ref }, { status, reason: reason || undefined, amount: p.amount });
  await notify(en.members, { action: status === "Verified" ? "Payment verified" : "Payment rejected", eventCode: en.eventCode, teamName: en.teamName, entryId: String(en._id), reason: reason || `PKR ${p.amount}` });
  res.json({ message: `Payment ${status.toLowerCase()}.` });
}
router.post("/payments/:id/verify", protect, allow("admin"), h((req, res) => decide(req, res, "Verified")));
router.post("/payments/:id/reject", protect, allow("admin"), h((req, res) => decide(req, res, "Rejected")));
router.post("/refunds", protect, allow("admin"), h(async (req, res) => {
  const tx = String(req.body.txId || "").trim(), key = tx.toLowerCase(), amount = Number(req.body.amount);
  if (!tx) throw httpError(400, "Enter a transaction ID.");
  if (!Number.isInteger(amount) || amount < 1) throw httpError(400, "Enter a positive whole-rupee amount.");
  const en = await Entry.findById(req.body.entryId);
  if (!en) throw httpError(404, "Entry not found.");
  const prior = await Refund.findOne({ txKey: key });
  if (prior) {
    if (same(prior.entry, en._id) && prior.amount === amount) return res.json({ message: "No change: this installment was already recorded." });
    throw httpError(409, "This transaction ID was already used for a different operation.");
  }
  if (await Payment.exists({ refKey: key })) throw httpError(409, "This transaction ID was already used for a different operation.");
  const st = await statement(en, await Event.findById(en.event));
  if (amount > st.refundDue) throw httpError(409, `The installment exceeds the unpaid entitlement (PKR ${st.refundDue}).`);
  const f = await getFestival();
  await Refund.create({ entry: en._id, event: en.event, tx, txKey: key, amount, by: req.user._id, at: f.clock });
  await audit(req.user, { _id: en.event, code: en.eventCode }, "refund", { refunded: st.refunded }, { refunded: st.refunded + amount, tx, entry: String(en._id) });
  await notify(en.members, { action: "Refund installment paid", eventCode: en.eventCode, teamName: en.teamName, entryId: String(en._id), reason: `PKR ${amount} · still due PKR ${st.refundDue - amount}` });
  res.status(201).json({ message: "Refund installment recorded." });
}));
router.get("/admin/statement", protect, allow("admin"), h(async (req, res) => {
  let id = req.query.entryId;
  if (!id && req.query.ref) { const p = await Payment.findOne({ refKey: String(req.query.ref).trim().toLowerCase() }); if (!p) throw httpError(404, "No payment has that reference."); id = p.entry; }
  const en = id && /^[0-9a-f]{24}$/i.test(id) ? await Entry.findById(id).populate("members captain", "name email") : null;
  if (!en) throw httpError(404, "Entry not found.");
  res.json({ statement: await statement(en, await Event.findById(en.event)), roster: en.members.map((m) => m.name), captain: en.captain?.name });
}));
router.get("/admin/report", protect, allow("admin"), h(async (req, res) => {
  const q = {};
  if (req.query.organizer) q.owner = req.query.organizer;
  if (req.query.event) q._id = req.query.event;
  const evs = await Event.find(q), counts = { Confirmed: 0, Waiting: 0, Withdrawn: 0, Expired: 0 };
  let receipts = 0, paid = 0, outstanding = 0;
  for (const ev of evs) for (const en of await Entry.find({ event: ev._id })) {
    counts[en.status]++;
    const s = await statement(en, ev);
    receipts += s.verified; paid += s.refunded; outstanding += s.refundDue;
  }
  res.json({ events: evs.length, counts, receipts, refundsPaid: paid, refundsOutstanding: outstanding, netCash: receipts - paid });
}));
router.get("/admin/events", protect, allow("admin"), h(async (req, res) => {
  const f = await getFestival();
  res.json({ events: (await Event.find().populate("owner", "name").sort({ code: 1 })).map((e) => ({ _id: e._id, code: e.code, title: e.title, owner: e.owner?.name, ownerId: e.owner?._id, published: e.published, state: eventState(e, f.clock), attendanceOpen: e.attendanceOpen })) });
}));
router.get("/admin/audit", protect, allow("admin"), h(async (req, res) => {
  const q = {};
  if (req.query.event) q.eventCode = String(req.query.event).trim().toUpperCase();
  if (req.query.action) q.action = req.query.action;
  res.json({ audit: await Audit.find(q).sort({ _id: -1 }).limit(300) });
}));

// ---------- cancellation ----------
router.post("/events/:id/cancel", protect, allow("admin"), h(async (req, res) => {
  const e = await Event.findById(req.params.id), f = await getFestival();
  if (!e) throw httpError(404, "Event not found.");
  if (e.isCancelled) return res.json({ message: "No change: the event is already cancelled." });
  const reason = String(req.body.reason || "").trim();
  if (!reason) throw httpError(400, "A cancellation reason is required.");
  if (!e.published) throw httpError(409, "Only a published event can be cancelled.");
  if (e.attendanceOpen) throw httpError(409, "An event cannot be cancelled once attendance has opened.");
  const before = { ...stored(e), state: eventState(e, f.clock) }, all = await Entry.find({ event: e._id }), affected = [];
  for (const en of all) {
    const verified = (await Payment.find({ entry: en._id, status: "Verified" })).reduce((s, p) => s + p.amount, 0);
    await Payment.updateMany({ entry: en._id, status: "Verified" }, { cancelNote: "verified-before-cancel" });
    await Payment.updateMany({ entry: en._id, status: "Pending" }, { status: "Void", decidedAt: f.clock, reason: "Event cancelled", cancelNote: "pending-at-cancel" });
    if (["Confirmed", "Waiting"].includes(en.status)) { en.status = "Withdrawn"; en.endedAt = f.clock; en.withdrawnBy = req.user._id; en.reason = "Event cancelled: " + reason; }
    en.entitlement = verified; en.voided = true; await en.save();
    if (en.team) await Team.updateOne({ _id: en.team }, { locked: false });
    affected.push(...en.members.map(String));
    await notify(en.members, { action: "Event cancelled", eventCode: e.code, teamName: en.teamName, entryId: String(en._id), reason: `${reason}${verified ? ` · Full refund entitlement PKR ${verified}` : ""}` });
  }
  await Invitation.updateMany({ event: e._id, status: "Pending" }, { status: "Expired", resolvedAt: f.clock });
  e.cancelledSession = { venue: e.venue, venueName: e.venueName, day: e.day, startTime: e.startTime, endTime: e.endTime };
  Object.assign(e, { isCancelled: true, cancellationReason: reason, cancellationAt: f.clock, scheduled: false, venueId: undefined, judges: [] });
  await e.save();
  await audit(req.user, e, "cancellation", before, { cancelled: true, reason, entries: all.length });
  await settle();
  res.json({ message: "Event cancelled. Verified payments are fully refundable." });
}));

// ---------- judges ----------
async function ranked(e) {
  const rows = [], incomplete = [];
  for (const en of await Entry.find({ event: e._id, kind: "team", status: "Confirmed", qualificationStatus: "Qualified" }).sort({ seq: 1 })) {
    const S = { design: 0, execution: 0, impact: 0 };
    let n = 0;
    for (const j of e.judges) {
      const sc = await Score.findOne({ entry: en._id, judge: j }).sort({ version: -1 });
      if (sc) { n++; for (const c of CRIT) S[c] += sc[c]; }
    }
    if (n < 3) incomplete.push(en.teamName);
    rows.push({ entryId: en._id, teamName: en.teamName, captain: en.captain, members: en.members, seq: en.seq, S });
  }
  return { rows, incomplete };
}
const N = (S) => 20 * S.design + 35 * S.execution + 45 * S.impact;
const d100 = (x) => Math.floor((2 * x + 3) / 6) / 100; // x/3 → two decimals, halves up
function rankRows(rows) {
  rows.sort((a, b) => N(b.S) - N(a.S) || b.S.impact - a.S.impact || a.seq - b.seq);
  return rows.map((r, i) => ({ ...r, rank: i + 1, design: d100(100 * r.S.design), execution: d100(100 * r.S.execution), impact: d100(100 * r.S.impact), total: Math.floor((2 * N(r.S) + 3) / 6) / 100 }));
}
async function judgeEntry(req, entryId) {
  const en = await Entry.findById(entryId), e = en && (await Event.findById(en.event));
  if (!e || !e.judges.some((j) => same(j, req.user._id))) throw httpError(403, "You are not assigned to this competition.");
  if (!e.attendanceFinal) throw httpError(409, "Scores open only after attendance is final.");
  if (en.status !== "Confirmed" || en.qualificationStatus !== "Qualified") throw httpError(409, "Scores can be given only to eligible teams.");
  return { en, e };
}
router.get("/judge/events", protect, allow("judge"), h(async (req, res) => {
  const out = [];
  for (const e of await Event.find({ judges: req.user._id, isCancelled: false }).sort({ startAt: 1 })) {
    const teams = [];
    if (e.attendanceFinal) for (const en of await Entry.find({ event: e._id, kind: "team", status: "Confirmed", qualificationStatus: "Qualified" }).sort({ seq: 1 }).populate("members", "name")) {
      const versions = await Score.find({ entry: en._id, judge: req.user._id }).sort({ version: 1 }), draft = await Draft.findOne({ entry: en._id, judge: req.user._id });
      teams.push({ entryId: en._id, teamName: en.teamName, members: en.members.map((m) => m.name), draft: draft && { design: draft.design, execution: draft.execution, impact: draft.impact }, current: versions.at(-1) || null, versions: versions.map((v) => ({ version: v.version, design: v.design, execution: v.execution, impact: v.impact, at: v.at })) });
    }
    out.push({ _id: e._id, code: e.code, title: e.title, day: e.day, startTime: e.startTime, endTime: e.endTime, venue: e.venueName, attendanceFinal: e.attendanceFinal, published: e.resultsPublished, progress: { submitted: teams.filter((t) => t.current).length, total: teams.length }, teams });
  }
  res.json({ events: out });
}));
router.post("/judge/draft", protect, allow("judge"), h(async (req, res) => {
  const { en, e } = await judgeEntry(req, req.body.entryId), v = {};
  for (const c of CRIT) if (req.body[c] !== "" && req.body[c] != null) { const n = Number(req.body[c]); if (!whole(n)) throw httpError(400, "Scores must be whole numbers from 0 to 100."); v[c] = n; }
  await Draft.findOneAndUpdate({ entry: en._id, judge: req.user._id }, { event: e._id, ...v }, { upsert: true });
  res.json({ message: "Private draft saved." });
}));
router.post("/judge/submit", protect, allow("judge"), h(async (req, res) => {
  const { en, e } = await judgeEntry(req, req.body.entryId), f = await getFestival();
  if (e.resultsPublished) throw httpError(409, "Results are published; evaluations can no longer be revised.");
  const v = CRIT.map((c) => req.body[c] === "" || req.body[c] == null ? NaN : Number(req.body[c]));
  if (!v.every(whole)) throw httpError(400, "Submit whole scores from 0 to 100 for Design, Execution and Impact.");
  const last = await Score.findOne({ entry: en._id, judge: req.user._id }).sort({ version: -1 });
  if (last && last.design === v[0] && last.execution === v[1] && last.impact === v[2]) return res.json({ message: "No change: these scores are already submitted." });
  await Score.create({ event: e._id, entry: en._id, judge: req.user._id, design: v[0], execution: v[1], impact: v[2], version: (last?.version || 0) + 1, at: f.clock, by: req.user._id });
  await Draft.deleteOne({ entry: en._id, judge: req.user._id });
  if (!e.judgesLocked) { e.judgesLocked = true; await e.save(); }
  res.status(201).json({ message: last ? "Revision submitted." : "Scores submitted." });
}));

// ---------- publication ----------
router.post("/events/:id/publish-results", protect, allow("organizer"), h(async (req, res) => {
  const e = await own(req, req.params.id), f = await getFestival();
  if (e.format !== "Competition" || e.isCancelled) throw httpError(409, "Results exist only for active competitions.");
  if (await Publication.exists({ event: e._id })) throw httpError(409, "Results are already published. Rankings change only through accepted appeals.");
  if (!e.attendanceFinal) throw httpError(409, "Attendance must be final first.");
  const { rows, incomplete } = await ranked(e);
  if (!rows.length) throw httpError(409, "At least one team must qualify before publication.");
  if (incomplete.length) throw httpError(409, `Every eligible team needs three submitted evaluations. Incomplete: ${incomplete.join(", ")}.`);
  const list = rankRows(rows);
  await Publication.create({ event: e._id, version: 1, at: f.clock, by: req.user._id, note: "First publication", rows: list });
  e.resultsPublished = true; await e.save();
  for (const r of list) await notify(r.members, { action: "Results published", eventCode: e.code, teamName: r.teamName, entryId: String(r.entryId), reason: `Rank ${r.rank} · Score ${r.total.toFixed(2)}` });
  await audit(req.user, e, "publication", null, { version: 1, ranking: list.map((r) => ({ team: r.teamName, rank: r.rank, total: r.total })) });
  res.status(201).json({ message: "Results published and locked." });
}));
router.get("/results", h(async (req, res) => {
  const out = [];
  for (const e of await Event.find({ resultsPublished: true })) out.push({ _id: e._id, code: e.code, title: e.title, versions: (await Publication.find({ event: e._id }).sort({ version: 1 })).map((p) => ({ version: p.version, at: p.at, note: p.note })) });
  res.json({ competitions: out });
}));
router.get("/results/:id", optionalAuth, h(async (req, res) => {
  const e = await Event.findById(req.params.id), pubs = await Publication.find({ event: req.params.id }).sort({ version: 1 });
  if (!e || !pubs.length) throw httpError(404, "No published results for this competition.");
  const p = pubs.find((x) => x.version === Number(req.query.version)) || pubs.at(-1), uid = req.user?._id, f = await getFestival();
  const mineRow = uid && p.rows.find((r) => r.members.some((m) => same(m, uid)));
  const body = { event: { code: e.code, title: e.title }, version: p.version, versions: pubs.map((x) => x.version), at: p.at, note: p.note,
    ranking: p.rows.map((r) => ({ rank: r.rank, teamName: r.teamName, total: r.total, ...(mineRow && same(mineRow.entryId, r.entryId) ? { design: r.design, execution: r.execution, impact: r.impact } : {}) })) };
  if (uid) {
    const en = await Entry.findOne({ event: e._id, members: uid, kind: "team", status: "Confirmed" });
    if (en && en.qualificationStatus === "Excluded") body.mine = { excluded: true, reason: en.qualificationReason };
    const latest = pubs.at(-1), lr = latest.rows.find((r) => same(r.captain, uid));
    if (lr) {
      const ap = await Appeal.findOne({ event: e._id, captain: uid });
      body.appeal = { entryId: lr.entryId, filed: ap ? { criterion: ap.criterion, status: ap.status, ruling: ap.ruling } : null, open: !ap && +f.clock < +pubs[0].at + 12 * 36e5 };
    }
  }
  res.json(body);
}));

// ---------- appeals ----------
router.post("/appeals", protect, allow("participant"), h(async (req, res) => {
  const pubs = await Publication.find({ event: req.body.eventId }).sort({ version: 1 }), f = await getFestival();
  if (!pubs.length) throw httpError(404, "No published results for this competition.");
  const latest = pubs.at(-1), row = latest.rows.find((r) => same(r.captain, req.user._id)), crit = req.body.criterion, grounds = String(req.body.grounds || "").trim();
  if (!row) throw httpError(403, "Only the recorded captain of a ranked team can appeal.");
  if (!CRIT.includes(crit)) throw httpError(400, "Choose Design, Execution or Impact.");
  if (!grounds) throw httpError(400, "Written grounds are required.");
  if (!(+f.clock < +pubs[0].at + 12 * 36e5)) throw httpError(409, "The 12-hour appeal window has closed.");
  if (await Appeal.exists({ event: req.body.eventId, captain: req.user._id })) throw httpError(409, "You have already appealed in this competition.");
  await Appeal.create({ event: req.body.eventId, entry: row.entryId, captain: req.user._id, criterion: crit, grounds, at: f.clock, basedOnVersion: latest.version, disputedSum: row.S[crit] });
  res.status(201).json({ message: "Appeal submitted." });
}));
router.get("/appeals", protect, allow("admin"), h(async (req, res) => {
  const out = [];
  for (const a of await Appeal.find().sort({ _id: -1 }).populate("captain", "name")) {
    const e = await Event.findById(a.event), latest = (await Publication.find({ event: a.event }).sort({ version: -1 }).limit(1))[0];
    const row = latest?.rows.find((r) => same(r.entryId, a.entry));
    out.push({ id: a._id, eventCode: e?.code, team: row?.teamName, captain: a.captain?.name, criterion: a.criterion, grounds: a.grounds, at: a.at, status: a.status, ruling: a.ruling, basedOnVersion: a.basedOnVersion, currentVersion: latest?.version, currentAverage: row ? d100(100 * row.S[a.criterion]) : null, rank: row?.rank });
  }
  res.json({ appeals: out });
}));
router.post("/appeals/:id/rule", protect, allow("admin"), h(async (req, res) => {
  const a = await Appeal.findById(req.params.id), f = await getFestival();
  if (!a) throw httpError(404, "Appeal not found.");
  if (a.status !== "Pending") throw httpError(409, "This appeal has already been ruled on.");
  const reason = String(req.body.reason || "").trim();
  if (!reason) throw httpError(400, "Reasons are required for a ruling.");
  const pubs = await Publication.find({ event: a.event }).sort({ version: 1 }), latest = pubs.at(-1);
  if (a.basedOnVersion !== latest.version && Number(req.body.reviewedVersion) !== latest.version)
    return res.status(409).json({ message: `The ranking was superseded (now version ${latest.version}). Review the current version and confirm it.`, currentVersion: latest.version });
  const e = await Event.findById(a.event);
  let after = null;
  if (req.body.accept === true) {
    const ns = Number(req.body.newScore), row = latest.rows.find((r) => same(r.entryId, a.entry));
    if (!whole(ns)) throw httpError(400, "The certified score must be a whole number from 0 to 100.");
    if (3 * ns === row.S[a.criterion]) throw httpError(409, "The certified score must differ from the disputed average.");
    const base = latest.rows.map((r) => ({ ...r, S: { ...r.S } }));
    base.find((r) => same(r.entryId, a.entry)).S[a.criterion] = 3 * ns;
    after = rankRows(base);
    await Publication.create({ event: a.event, version: latest.version + 1, at: f.clock, by: req.user._id, note: `Appeal accepted: ${a.criterion} set to ${ns}`, appeal: a._id, rows: after });
    for (const r of after) {
      const old = latest.rows.find((x) => same(x.entryId, r.entryId));
      if (same(r.entryId, a.entry) || old.rank !== r.rank || old.total !== r.total) await notify(r.members, { action: "Ranking updated", eventCode: e.code, teamName: r.teamName, entryId: String(r.entryId), reason: `Rank ${r.rank} · Score ${r.total.toFixed(2)}` });
    }
  } else await notify([a.captain], { action: "Appeal rejected", eventCode: e.code, reason });
  a.status = req.body.accept === true ? "Accepted" : "Rejected";
  a.ruling = { by: req.user.name, at: f.clock, reason, newScore: req.body.accept === true ? Number(req.body.newScore) : undefined, version: after ? latest.version + 1 : latest.version };
  await a.save();
  await audit(req.user, e, "ruling", { status: "Pending", version: latest.version }, { status: a.status, reason, newVersion: after ? latest.version + 1 : undefined });
  res.json({ message: `Appeal ${a.status.toLowerCase()}.` });
}));

// ---------- participant schedule ----------
router.get("/my-schedule", protect, allow("participant"), h(async (req, res) => {
  const sessions = [], waiting = [], unscheduled = [];
  for (const en of await Entry.find({ members: req.user._id, status: { $in: ["Confirmed", "Waiting"] } })) {
    const e = await Event.findById(en.event), row = { entryId: en._id, code: e.code, title: e.title, teamName: en.teamName, day: e.day, startTime: e.startTime, endTime: e.endTime, venue: e.venueName, startAt: e.startAt, status: en.status };
    if (en.status === "Waiting") waiting.push(row);
    else if (e.scheduled) sessions.push(row);
    else unscheduled.push(row);
  }
  sessions.sort((a, b) => +a.startAt - +b.startAt);
  res.json({ sessions, waiting, unscheduled });
}));
export default router;
