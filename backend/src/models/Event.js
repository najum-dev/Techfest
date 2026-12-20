import mongoose from "mongoose";
const eventSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z0-9]+$/,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    format: { type: String, enum: ["Workshop", "Competition"], required: true },
    name: { type: String, trim: true },
    venue: { type: String, trim: true },
    day: { type: String, trim: true },
    startTime: { type: String, trim: true },
    endTime: { type: String, trim: true },
    version: { type: Number, default: 0 },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      max: 20,
      validate: Number.isInteger,
    },
    // Capacity reduction below confirmed entries is handled at the API level;
    // Mongoose validator Number.isInteger ensures only integer capacities.
    fee: {
      type: Number,
      required: true,
      min: 0,
      max: 6500,
      validate: Number.isInteger,
    },
    openingAt: { type: Date, required: true },
    closingAt: { type: Date, required: true },
    published: { type: Boolean, default: false },
    isCancelled: { type: Boolean, default: false },
    cancellationReason: { type: String, trim: true },
    cancellationAt: { type: Date },
    appealWindowEndsAt: { type: Date },
    appeals: {
      type: Map,
      of: String,
      default: {},
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);
eventSchema.index({ code: 1 }, { unique: true });
export default mongoose.model("Event", eventSchema);
