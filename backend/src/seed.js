import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "./models/User.js";
import Festival from "./models/Festival.js";
import Event from "./models/Event.js";
import { Entry, Team, Invitation, Notice } from "./models/Registration.js";
import { Venue, Payment, Refund, Draft, Score, Publication, Appeal, Audit } from "./models/Program.js";
for (const key of ["ADMIN_PASSWORD", "SEED_PASSWORD"])
  if (!process.env[key]) throw new Error(key + " is required");
await mongoose.connect(process.env.MONGODB_URI);
await Promise.all([
  User.deleteMany({}),
  Festival.deleteMany({}),
  Event.deleteMany({}),
  Entry.deleteMany({}),
  Team.deleteMany({}),
  Invitation.deleteMany({}),
  Notice.deleteMany({}),
  ...[Venue, Payment, Refund, Draft, Score, Publication, Appeal, Audit].map((m) => m.deleteMany({})),
]);
const hash = (password) => bcrypt.hash(password, 12);
const admin = await User.create({
  name: process.env.ADMIN_NAME || "Festival Administrator",
  email: (process.env.ADMIN_EMAIL || "admin@festival.test")
    .trim()
    .toLowerCase(),
  password: await hash(process.env.ADMIN_PASSWORD ),
  role: "admin",
});
const org1 = await User.create({
  name: "Ayesha Khan",
  email: "ayesha.organizer@festival.test",
  password: await hash(process.env.SEED_PASSWORD),
  role: "organizer",
});
const org2 = await User.create({
  name: "Hamza Ali",
  email: "hamza.organizer@festival.test",
  password: await hash(process.env.SEED_PASSWORD),
  role: "organizer",
});
await User.create({
  name: "Demo Participant",
  email: "participant@festival.test",
  password: await hash(process.env.SEED_PASSWORD),
  role: "participant",
  university: "Example University",
  division: "A",
});
await User.create({
  name: "Judge One",
  email: "judge@festival.test",
  password: await hash(process.env.SEED_PASSWORD),
  role: "judge",
});
const firstDate = "2027-01-15";
const clock = new Date("2027-01-05T09:00:00+05:00");
await Festival.create({
  title: "University Technology Festival",
  profileId: "UTF-P31-2027",
  firstDate,
  clock,
  datesLocked: true,
});
const at = (d) => new Date(`2027-01-${d}:00+05:00`);
const sample = [
  ["AIW101", "Applied AI Workshop", "Build a small AI application from scratch.", "Workshop", 18, 1500, "02T09:00", "08T17:00", org1, true],
  ["ROB102", "Robotics Lab", "Build and test an autonomous robot.", "Workshop", 16, 1500, "03T09:00", "09T17:00", org2, true],
  ["CYB201", "Cybersecurity Challenge", "Solve practical security problems as a team.", "Competition", 12, 1000, "01T09:00", "04T17:00", org2, true],
  ["WEB103", "Modern Web Sprint", "Ship a web application in one session.", "Workshop", 20, 2500, "01T10:00", "03T17:00", org1, true],
  ["DAT202", "Data Science Showcase", "Present a data-driven solution.", "Competition", 10, 2000, "06T09:00", "12T17:00", org1, true],
  ["UX301", "Human-Centred Design", "Practise user research and usability testing.", "Workshop", 15, 0, "07T09:00", "13T17:00", org2, true],
  ["IOT302", "Internet of Things Demo", "Demonstrate a working IoT model.", "Competition", 8, 3000, "08T09:00", "14T17:00", org1, true],
  ["GAME401", "Game Jam", "Design and present a playable game.", "Competition", 20, 500, "09T09:00", "14T18:00", org2, false],
];
const dayMap = { '01': 'Day 1', '02': 'Day 1', '03': 'Day 1', '04': 'Day 1', '05': 'Day 2', '06': 'Day 2', '07': 'Day 2', '08': 'Day 2', '09': 'Day 3', };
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
] of sample) {
  const openMatch = open.match(/(\d+)T/);
  const closeMatch = close.match(/(\d+)T/);
  const dayNum = openMatch ? openMatch[1] : '01';
  const startTime = openMatch ? open.match(/T(\d+):00/)[1] + ':00' : '09:00';
  const endTime = closeMatch ? close.match(/T(\d+):00/)[1] + ':00' : '17:00';
  await Event.create({
    code,
    title,
    description,
    format,
    name: title,
    venue: `Venue ${code.slice(0, 3)}`,
    day: dayMap[dayNum] || `Day ${dayNum}`,
    startTime,
    endTime,
    capacity,
    fee,
    openingAt: at(open),
    closingAt: at(close),
    owner: owner._id,
    published,
  });
}
for (const n of ["Two", "Three"])
  await User.create({ name: "Judge " + n, email: `judge${n === "Two" ? 2 : 3}@festival.test`, password: await hash(process.env.SEED_PASSWORD), role: "judge" });
const venues = {};
for (const [code, name, seats] of [["MAIN", "Main Hall", 80], ["LAB1", "Innovation Lab", 60], ["HALL2", "Seminar Hall", 40]])
  venues[code] = await Venue.create({ code, name, seats });
const place = async (code, v, day, startTime, endTime) => {
  const venue = venues[v];
  await Event.updateOne({ code }, { venueId: venue._id, venue: venue.code, venueName: venue.name, day, startTime, endTime, startAt: new Date(`${day}T${startTime}:00+05:00`), endAt: new Date(`${day}T${endTime}:00+05:00`), scheduled: true, version: 1 });
};
await place("AIW101", "MAIN", "2027-01-15", "09:00", "11:00");
await place("ROB102", "MAIN", "2027-01-15", "11:00", "13:00");
await place("CYB201", "LAB1", "2027-01-16", "09:00", "12:00");
console.log("Seed completed. Admin:", admin.email);
await mongoose.disconnect();
