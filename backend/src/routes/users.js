import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { protect, allow } from "../middleware/auth.js";
import httpError from "../utils/httpError.js";
const router = Router();
router.get("/", protect, allow("admin"), async (req, res, next) => {
  try {
    const { q = "", role = "" } = req.query;
    const filter = {};
    if (role) filter.role = role;
    const term = String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (term)
      filter.$or = [
        { name: { $regex: term, $options: "i" } },
        { email: { $regex: term, $options: "i" } },
      ];
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .select("-password");
    res.json({ users });
  } catch (error) {
    next(error);
  }
});
router.post("/", protect, allow("admin"), async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    if (
      !name?.trim() ||
      !email?.trim() ||
      !password ||
      !["organizer", "judge"].includes(role)
    )
      throw httpError(
        400,
        "Provide name, email, password and role Organizer or Judge.",
      );
    if (password.length < 8)
      throw httpError(400, "Password must contain at least 8 characters.");
    const normalized = email.trim().toLowerCase();
    if (await User.exists({ email: normalized }))
      throw httpError(409, "An account with this email already exists.");
    const user = await User.create({
      name: name.trim(),
      email: normalized,
      password: await bcrypt.hash(password, 12),
      role,
    });
    res.status(201).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
});
export default router;
