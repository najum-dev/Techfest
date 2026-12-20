import mongoose from "mongoose";
const { Schema } = mongoose;
const ref = (to) => ({ type: Schema.Types.ObjectId, ref: to });
const entrySchema = new Schema({
  event: ref("Event"), eventCode: String, kind: { type: String, enum: ["workshop", "team"] },
  team: ref("Team"), teamName: String, captain: ref("User"), members: [ref("User")], division: String,
  status: { type: String, enum: ["Confirmed", "Waiting", "Withdrawn", "Expired"] }, seq: Number,
  submittedAt: Date, confirmedAt: Date, endedAt: Date, withdrawnBy: ref("User"), reason: String,
  invoice: { type: Schema.Types.Mixed, default: null },
  paymentRef: { type: String, sparse: true, unique: true, set: function(v) { return v ? String(v).trim().toLowerCase() : undefined; } },
  paymentStatus: { type: String, enum: ["Pending", "Verified", "Rejected", "Settled"], default: "Pending" },
  paymentAmount: { type: Number, default: 0 },
  paymentDue: { type: Date },
  // Idempotency / transaction tracking
  transactionId: { type: String, sparse: true, unique: true, set: function(v) { return v ? String(v).trim().toLowerCase() : undefined; } },
  // Refund tracking
  refundRatio: { type: Number, default: 0 },      // 1 = full, 0.9 = 90%
  refundAmount: { type: Number, default: 0 },     // total refunded so far
  refundTransactionId: { type: String },         // latest installment transaction ID
  // Financial summary fields (computed on-report, not stored by default)
  // Workshop attendance tracking
  workshopAttendance: { type: Boolean, default: false },
  // Competition qualification tracking
  qualificationStatus: { type: String, enum: ["Qualified", "Excluded", "Pending"], default: "Pending" },
  qualificationReason: { type: String, trim: true },
  entitlement: { type: Number, default: 0 },
  voided: { type: Boolean, default: false },
  attendance: [{ _id: false, user: ref("User"), present: Boolean }],
});
entrySchema.index({ event: 1, members: 1 }, { unique: true, partialFilterExpression: { status: { $in: ["Confirmed", "Waiting"] } } });
const teamSchema = new Schema({ name: String, event: ref("Event"), eventCode: String, captain: ref("User"), members: [ref("User")], locked: { type: Boolean, default: false } });
const invitationSchema = new Schema({
  team: ref("Team"), teamName: String, event: ref("Event"), eventCode: String, sender: ref("User"), recipient: ref("User"),
  status: { type: String, enum: ["Pending", "Accepted", "Declined", "Revoked", "Expired"], default: "Pending" }, createdAt: Date, resolvedAt: Date,
});
const noticeSchema = new Schema({ user: ref("User"), action: String, eventCode: String, teamName: String, entryId: String, actor: String, reason: String, read: { type: Boolean, default: false }, createdAt: Date });
const evaluationSchema = new Schema({
  judge: ref("User"), event: ref("Event"), entry: ref("Entry"),
  design: { type: Number, min: 0, max: 100 }, execution: { type: Number, min: 0, max: 100 }, impact: { type: Number, min: 0, max: 100 },
  status: { type: String, enum: ["Draft", "Submitted", "Revoked"], default: "Draft" },
  submittedAt: Date, submittedBy: ref("User"),
  revisionOf: ref("Evaluation"), // for versioning
});
evaluationSchema.index({ judge: 1, event: 1, entry: 1 });
export const Evaluation = mongoose.model("Evaluation", evaluationSchema);
export const Entry = mongoose.model("Entry", entrySchema);
export const Team = mongoose.model("Team", teamSchema);
export const Invitation = mongoose.model("Invitation", invitationSchema);
export const Notice = mongoose.model("Notice", noticeSchema);


