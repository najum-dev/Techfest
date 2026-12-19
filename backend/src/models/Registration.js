import mongoose from "mongoose";
const { Schema } = mongoose;
const ref = (to) => ({ type: Schema.Types.ObjectId, ref: to });
const entrySchema = new Schema({
  event: ref("Event"), eventCode: String, kind: { type: String, enum: ["workshop", "team"] },
  team: ref("Team"), teamName: String, captain: ref("User"), members: [ref("User")], division: String,
  status: { type: String, enum: ["Confirmed", "Waiting", "Withdrawn", "Expired"] }, seq: Number,
  submittedAt: Date, confirmedAt: Date, endedAt: Date, withdrawnBy: ref("User"), reason: String,
});
entrySchema.index({ event: 1, members: 1 }, { unique: true, partialFilterExpression: { status: { $in: ["Confirmed", "Waiting"] } } });
const teamSchema = new Schema({ name: String, event: ref("Event"), eventCode: String, captain: ref("User"), members: [ref("User")], locked: { type: Boolean, default: false } });
const invitationSchema = new Schema({
  team: ref("Team"), teamName: String, event: ref("Event"), eventCode: String, sender: ref("User"), recipient: ref("User"),
  status: { type: String, enum: ["Pending", "Accepted", "Declined", "Revoked", "Expired"], default: "Pending" }, createdAt: Date, resolvedAt: Date,
});
const noticeSchema = new Schema({ user: ref("User"), action: String, eventCode: String, teamName: String, entryId: String, actor: String, reason: String, read: { type: Boolean, default: false }, createdAt: Date });
export const Entry = mongoose.model("Entry", entrySchema);
export const Team = mongoose.model("Team", teamSchema);
export const Invitation = mongoose.model("Invitation", invitationSchema);
export const Notice = mongoose.model("Notice", noticeSchema);
