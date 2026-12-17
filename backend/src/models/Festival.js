import mongoose from "mongoose";
const festivalSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    profileId: { type: String, required: true, unique: true },
    firstDate: { type: String, required: true },
    clock: { type: Date, required: true },
    datesLocked: { type: Boolean, default: false },
  },
  { timestamps: true },
);
export default mongoose.model("Festival", festivalSchema);
