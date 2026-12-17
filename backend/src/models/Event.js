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
    capacity: {
      type: Number,
      required: true,
      min: 1,
      max: 20,
      validate: Number.isInteger,
    },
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
