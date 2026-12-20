import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import authRoutes from "./routes/auth.js";
import festivalRoutes from "./routes/festival.js";
import eventRoutes from "./routes/events.js";
import userRoutes from "./routes/users.js";
import registrationRoutes, { processClosings } from "./routes/registration.js";
import programRoutes from "./routes/program.js";
import lock from "./middleware/lock.js";
const app = express();
const required = ["MONGODB_URI", "JWT_SECRET"];
for (const key of required) {
  if (!process.env[key]) {
    console.error("Missing environment variable:", key);
    process.exit(1);
  }
}
app.use(helmet());
app.use(
  cors({
    origin: (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(","),
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));
app.use("/api/auth/login", rateLimit({ windowMs: 15 * 60 * 1000, max: 30 }));
app.get("/api/health", (req, res) =>
  res.json({ ok: true, service: "university-tech-festival-api" }),
);
app.use(["/api/events", "/api/festival", "/api/registration", "/api/program"], lock);
app.put("/api/festival", (req, res, next) => {
  const json = res.json.bind(res);
  res.json = async (body) => {
    try {
      if (res.statusCode < 400) await processClosings();
    } catch (error) {
      console.error(error);
    }
    return json(body);
  };
  next();
});
app.use("/api/auth", authRoutes);
app.use("/api/festival", festivalRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/users", userRoutes);
app.use("/api/registration", registrationRoutes);
app.use("/api/program", programRoutes);
app.use((req, res) => res.status(404).json({ message: "Route not found." }));
app.use((error, req, res, next) => {
  console.error(error);
  if (error.name === "CastError") return res.status(404).json({ message: "Record not found." });
  res
    .status(error.status || 500)
    .json({ message: error.message || "Unexpected server error." });
});
const port = process.env.PORT || 5000;
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => app.listen(port, () => console.log("API running on port", port)))
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });
