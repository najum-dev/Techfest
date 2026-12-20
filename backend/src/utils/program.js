import Event from "../models/Event.js";
import { Entry } from "../models/Registration.js";
import { Payment, Refund, Audit } from "../models/Program.js";
import { getFestival } from "./festival.js";
const sum = (a, k = "amount") => a.reduce((s, x) => s + (x[k] || 0), 0);
export const overlap = (a, b) => +a.startAt < +b.endAt && +b.startAt < +a.endAt;
export const need = (e) => (e.format === "Workshop" ? e.capacity : 4 * e.capacity);
export async function audit(actor, ev, action, before, after) {
  const f = await getFestival(), sys = actor === "System";
  await Audit.create({ at: f.clock, actor: sys ? "System" : `${actor.name} (${actor.role})`, actorId: sys ? undefined : actor._id, event: ev?._id, eventCode: ev?.code, action, before, after });
}
// 20% off when confirmed strictly before the registration-window midpoint; whole rupees, halves up.
export function invoiceOf(event, confirmedAt) {
  const fee = event.fee, mid = (+event.openingAt + +event.closingAt) / 2;
  const discounted = +new Date(confirmedAt) < mid;
  const charge = discounted ? Math.floor((fee * 8 + 5) / 10) : fee;
  return { fee, discounted, discount: fee - charge, charge };
}
export async function conflictsFor(members, ev, entryId) {
  if (!ev || !ev.scheduled || ev.isCancelled || !ev.startAt) return [];
  const out = [], ids = members.map(String);
  for (const en of await Entry.find({ members: { $in: members }, status: "Confirmed", event: { $ne: ev._id } })) {
    const o = await Event.findById(en.event);
    if (!o || !o.scheduled || o.isCancelled || !overlap(o, ev)) continue;
    for (const u of en.members) if (ids.includes(String(u))) out.push({ userId: u, entryId: en._id, eventCode: o.code });
  }
  return out;
}
export async function statement(entry, event) {
  const payments = await Payment.find({ entry: entry._id }).sort({ _id: 1 }), refunds = await Refund.find({ entry: entry._id }).sort({ _id: 1 });
  const confirmed = !!entry.confirmedAt, inv = confirmed ? invoiceOf(event, entry.confirmedAt) : null;
  const verified = sum(payments.filter((p) => p.status === "Verified")), charge = inv?.charge || 0;
  const balance = entry.voided || !confirmed ? 0 : Math.max(0, charge - verified);
  const refunded = sum(refunds), entitlement = entry.entitlement || 0;
  return {
    entryId: entry._id, eventCode: entry.eventCode, eventTitle: event?.title, status: entry.status, kind: entry.kind, teamName: entry.teamName,
    confirmedAt: entry.confirmedAt, fee: inv?.fee ?? event?.fee, discount: inv?.discount || 0, charge, verified, balance,
    settled: confirmed && !entry.voided && balance === 0, voided: !!entry.voided, entitlement, refunded, refundDue: Math.max(0, entitlement - refunded),
    pending: payments.find((p) => p.status === "Pending")?._id || null,
    payments: payments.map((p) => ({ id: p._id, ref: p.ref, amount: p.amount, status: p.status, reason: p.reason, at: p.submittedAt, note: p.cancelNote })),
    installments: refunds.map((r) => ({ tx: r.tx, amount: r.amount, at: r.at })),
  };
}
