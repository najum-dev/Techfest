import jwt from "jsonwebtoken";
import User from "../models/User.js";
import httpError from "../utils/httpError.js";
export async function protect(req, res, next) {
  try {
    const token = req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice(7)
      : null;
    if (!token) throw httpError(401, "Please sign in to continue.");
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id);
    if (!user) throw httpError(401, "Account not found. Please sign in again.");
    req.user = user;
    next();
  } catch (error) {
    next(
      error.status
        ? error
        : httpError(
            401,
            "Session is invalid or expired. Please sign in again.",
          ),
    );
  }
}
export function optionalAuth(req, res, next) {
  const token = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : null;
  if (!token) return next();
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    User.findById(payload.id)
      .then((user) => {
        req.user = user || null;
        next();
      })
      .catch(next);
  } catch (error) {
    next(httpError(401, "Session is invalid or expired."));
  }
}
export const allow =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user.role)
      ? next()
      : next(
          httpError(403, "You do not have permission to perform this action."),
        );
