import mongoose from "mongoose";
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["participant", "organizer", "judge", "admin"],
      default: "participant",
      required: true,
    },
    university: { type: String, trim: true, default: "" },
    division: { type: String, enum: ["A", "B", "C"], default: "A" },
  },
  { timestamps: true },
);
userSchema.index({ email: 1 }, { unique: true });
export default mongoose.model("User", userSchema);
