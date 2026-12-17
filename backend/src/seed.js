import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "./models/User.js";
import Festival from "./models/Festival.js";
import Event from "./models/Event.js";
await mongoose.connect(process.env.MONGODB_URI);
await Promise.all([
  User.deleteMany({}),
  Festival.deleteMany({}),
  Event.deleteMany({}),
]);
const hash = (password) => bcrypt.hash(password, 12);
const admin = await User.create({
  name: process.env.ADMIN_NAME || "Festival Administrator",
  email: (process.env.ADMIN_EMAIL || "admin@festival.test")
    .trim()
    .toLowerCase(),
  password: await hash(process.env.ADMIN_PASSWORD || "ChangeThisAdmin123!"),
  role: "admin",
});
const org1 = await User.create({
  name: "Ayesha Khan",
  email: "ayesha.organizer@festival.test",
  password: await hash("Organizer123!"),
  role: "organizer",
});
const org2 = await User.create({
  name: "Hamza Ali",
  email: "hamza.organizer@festival.test",
  password: await hash("Organizer123!"),
  role: "organizer",
});
await User.create({
  name: "Demo Participant",
  email: "participant@festival.test",
  password: await hash("Participant123!"),
  role: "participant",
  university: "Example University",
  division: "A",
});
await User.create({
  name: "Demo Judge",
  email: "judge@festival.test",
  password: await hash("Judge123!"),
  role: "judge",
});
const firstDate = "2027-01-15";
const clock = new Date("2027-01-08T09:00:00+05:00");
await Festival.create({
  title: "University Technology Festival",
  profileId: "UTF-P31-2027",
  firstDate,
  clock,
  datesLocked: false,
});
const at = (time) => new Date("2027-01-15T" + time + ":00+05:00");
const sample = [
  [
    "AIW101",
    "Applied AI Workshop",
    "A practical introduction to building useful AI applications.",
    "Workshop",
    18,
    1500,
    "09:00",
    "11:00",
    org1,
    true,
  ],
  [
    "ROB102",
    "Robotics Lab",
    "Build and test a small autonomous robotics prototype.",
    "Workshop",
    16,
    1500,
    "10:00",
    "12:00",
    org2,
    true,
  ],
  [
    "WEB103",
    "Modern Web Sprint",
    "A hands-on workshop on modern web application foundations.",
    "Workshop",
    20,
    2500,
    "13:00",
    "15:00",
    org1,
    true,
  ],
  [
    "CYB201",
    "Cybersecurity Challenge",
    "A competition focused on practical security problem solving.",
    "Competition",
    12,
    1000,
    "08:00",
    "10:00",
    org2,
    true,
  ],
  [
    "DAT202",
    "Data Science Showcase",
    "Present data-driven solutions to a practical challenge.",
    "Competition",
    10,
    2000,
    "14:00",
    "16:00",
    org1,
    true,
  ],
  [
    "UX301",
    "Human-Centred Design",
    "Explore user research, prototyping and usability testing.",
    "Workshop",
    15,
    0,
    "16:00",
    "18:00",
    org2,
    true,
  ],
  [
    "IOT302",
    "Internet of Things Demo",
    "Design an IoT concept and demonstrate a working model.",
    "Competition",
    8,
    3000,
    "18:00",
    "20:00",
    org1,
    false,
  ],
];
for (const [
  code,
  title,
  description,
  format,
  capacity,
  fee,
  open,
  close,
  owner,
  published,
] of sample)
  await Event.create({
    code,
    title,
    description,
    format,
    capacity,
    fee,
    openingAt: at(open),
    closingAt: at(close),
    owner: owner._id,
    published,
  });
console.log(
  "\nSeed completed. Admin:",
  admin.email,
  "/",
  process.env.ADMIN_PASSWORD || "ChangeThisAdmin123!",
);
console.log("Organizer 1: ayesha.organizer@festival.test / Organizer123!");
console.log("Organizer 2: hamza.organizer@festival.test / Organizer123!");
console.log("Participant: participant@festival.test / Participant123!");
console.log("Judge: judge@festival.test / Judge123!\n");
await mongoose.disconnect();
