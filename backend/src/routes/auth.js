import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";
import httpError from "../utils/httpError.js";
const router = Router();
const safeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  university: user.university,
  division: user.division,
});
router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password, university, division } = req.body;
    if (
      !name?.trim() ||
      !email?.trim() ||
      !password ||
      !university?.trim() ||
      !["A", "B", "C"].includes(division)
    )
      throw httpError(
        400,
        "Complete all fields and choose division A, B or C.",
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
      university: university.trim(),
      division,
      role: "participant",
    });
    res.status(201).json({ user: safeUser(user) });
  } catch (error) {
    next(error);
  }
});
router.post("/login", async (req, res, next) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const user = await User.findOne({ email }).select("+password");
    if (
      !user ||
      !(await bcrypt.compare(req.body.password || "", user.password))
    )
      throw httpError(401, "Email or password is incorrect.");
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "1d" },
    );
    res.json({ token, user: safeUser(user) });
  } catch (error) {
    next(error);
  }
});
router.get("/me", protect, (req, res) =>
  res.json({ user: safeUser(req.user) }),
);
router.put("/profile", protect, async (req, res, next) => {
  try {
    if (req.user.role !== "participant")
      throw httpError(403, "Only participants can update this profile.");
    const { name, university } = req.body;
    if (!name?.trim() || !university?.trim())
      throw httpError(400, "Name and university are required.");
    req.user.name = name.trim();
    req.user.university = university.trim();
    await req.user.save();
    res.json({ user: safeUser(req.user) });
  } catch (error) {
    next(error);
  }
});
export default router;
