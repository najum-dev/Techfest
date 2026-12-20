import mongoose from "mongoose";
const { Schema } = mongoose;
const ref = (to) => ({ type: Schema.Types.ObjectId, ref: to });
const M = Schema.Types.Mixed;
export const Venue = mongoose.model("Venue", new Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9]+$/ },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  seats: { type: Number, required: true, min: 1, validate: Number.isInteger },
}));
export const Payment = mongoose.model("Payment", new Schema({
  entry: ref("Entry"), event: ref("Event"), ref: { type: String, required: true }, refKey: { type: String, required: true, unique: true },
  amount: Number, status: { type: String, enum: ["Pending", "Verified", "Rejected", "Void"], default: "Pending" },
  reason: String, submittedBy: ref("User"), submittedAt: Date, decidedAt: Date, decidedBy: ref("User"), cancelNote: String,
}));
export const Refund = mongoose.model("Refund", new Schema({
  entry: ref("Entry"), event: ref("Event"), tx: String, txKey: { type: String, required: true, unique: true }, amount: Number, by: ref("User"), at: Date,
}));
export const Draft = mongoose.model("Draft", new Schema({
  event: ref("Event"), entry: ref("Entry"), judge: ref("User"), design: Number, execution: Number, impact: Number,
}).index({ entry: 1, judge: 1 }, { unique: true }));
export const Score = mongoose.model("Score", new Schema({
  event: ref("Event"), entry: ref("Entry"), judge: ref("User"), design: Number, execution: Number, impact: Number, version: Number, at: Date, by: ref("User"),
}).index({ entry: 1, judge: 1, version: 1 }, { unique: true }));
export const Publication = mongoose.model("Publication", new Schema({
  event: ref("Event"), version: Number, at: Date, by: ref("User"), note: String, appeal: ref("Appeal"), rows: [M],
}).index({ event: 1, version: 1 }, { unique: true }));
export const Appeal = mongoose.model("Appeal", new Schema({
  event: ref("Event"), entry: ref("Entry"), captain: ref("User"), criterion: String, grounds: String, at: Date,
  status: { type: String, enum: ["Pending", "Accepted", "Rejected"], default: "Pending" }, basedOnVersion: Number, disputedSum: Number,
  ruling: M,
}).index({ event: 1, captain: 1 }, { unique: true }));
export const Audit = mongoose.model("Audit", new Schema({
  at: Date, actor: String, actorId: ref("User"), event: ref("Event"), eventCode: String, action: String, before: M, after: M,
}, { timestamps: { createdAt: "recordedAt", updatedAt: false } }));
