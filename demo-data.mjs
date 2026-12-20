// Adds demo data through your running API. Does NOT change any code or delete anything.
// Usage (project root, backend running): node demo-data.mjs
import fs from "fs";
const env = {};
try { for (const l of fs.readFileSync("backend/.env", "utf8").split(/\r?\n/)) { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || env.ADMIN_PASSWORD, PASS = process.env.SEED_PASSWORD || env.SEED_PASSWORD;
const BASE = (process.env.API || "http://localhost:5000") + "/api";
if (!ADMIN_PASSWORD || !PASS) throw new Error("Set ADMIN_PASSWORD and SEED_PASSWORD in backend/.env");
const call = async (method, path, token, body) => {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(token && { authorization: "Bearer " + token }) }, body: body && JSON.stringify(body) });
  return { ok: r.ok, s: r.status, b: await r.json().catch(() => ({})) };
};
const log = (label, r) => console.log((r.ok ? "  ok   " : "  skip ") + label + (r.ok ? "" : " -> " + (r.b.message || r.s)));
const login = async (email, password) => (await call("POST", "/auth/login", null, { email, password })).b.token;
const admin = await login("admin@festival.test", ADMIN_PASSWORD);
const org = { ayesha: await login("ayesha.organizer@festival.test", PASS), hamza: await login("hamza.organizer@festival.test", PASS) };
if (!admin || !org.ayesha || !org.hamza) throw new Error("Login failed: check ADMIN_PASSWORD / SEED_PASSWORD and that the database was seeded.");

console.log("Judges");
for (const [n, e] of [["Judge Two", "judge2@festival.test"], ["Judge Three", "judge3@festival.test"]])
  log(n, await call("POST", "/users", admin, { name: n, email: e, password: PASS, role: "judge" }));

console.log("Participants");
const people = [["Sara Ahmed", "A"], ["Bilal Khan", "B"], ["Hira Noor", "C"], ["Usman Tariq", "A"], ["Zainab Ali", "B"], ["Omar Farooq", "C"], ["Maryam Shah", "A"], ["Hassan Raza", "B"]];
const P = [];
for (const [i, [name, division]] of people.entries()) {
  const email = `demo.p${i + 1}@festival.test`;
  log(name, await call("POST", "/auth/register", null, { name, email, password: PASS, university: "COMSATS University Islamabad", division }));
  P.push(await login(email, PASS));
}

console.log("Venues");
for (const [code, name, seats] of [["HALL1", "Main Hall", 30], ["LAB1", "Computer Lab", 20], ["ARENA", "Innovation Arena", 60]])
  log(code, await call("POST", "/program/venues", admin, { code, name, seats }));
const venues = (await call("GET", "/program/venues")).b.venues || [];
const venue = (c) => venues.find((v) => v.code === c)?._id;

console.log("Extra open workshop with a small capacity (to show the waiting list)");
let r = await call("POST", "/events", org.hamza, { code: "DEMOWAIT", title: "Hands-on Git Workshop", description: "Small workshop used to demonstrate the waiting list.", format: "Workshop", capacity: 2, fee: 700, openingAt: "2027-01-05T10:00+05:00", closingAt: "2027-01-12T17:00+05:00" });
log("create DEMOWAIT", r);
if (r.ok) log("publish DEMOWAIT", await call("POST", `/events/${r.b.event._id}/publish`, org.hamza));
const fest = (await call("GET", "/festival")).b.festival;
if (+new Date(fest.clock) < +new Date("2027-01-05T10:00+05:00"))
  log("advance the festival clock to 5 Jan 10:00 so DEMOWAIT is open", await call("PUT", "/festival", admin, { title: fest.title, firstDate: fest.firstDate, clock: "2027-01-05T10:00+05:00" }));
const events = async () => (await call("GET", "/festival")).b.events || [];
const ev = async (code) => (await events()).find((e) => e.code === code);

console.log("Registrations");
const ids = {};
for (const c of ["AIW101", "ROB102", "DEMOWAIT", "DAT202"]) ids[c] = (await ev(c))?._id;
const request = async (p, code) => call("POST", "/registration/entries", P[p], { eventId: ids[code] });
for (const [p, code] of [[0, "AIW101"], [1, "AIW101"], [2, "AIW101"], [0, "ROB102"], [3, "ROB102"], [4, "DEMOWAIT"], [5, "DEMOWAIT"], [6, "DEMOWAIT"], [7, "DEMOWAIT"]])
  log(`participant ${p + 1} -> ${code}`, await request(p, code));

console.log("Teams for the open competition DAT202");
const email = (i) => `demo.p${i + 1}@festival.test`;
const mkTeam = async (cap, name) => (await call("POST", "/registration/teams", P[cap], { eventId: ids.DAT202, name })).b.team;
const t1 = await mkTeam(0, "Pixel Pirates"), t2 = await mkTeam(3, "Stack Overflowers");
const invite = async (team, cap, who) => call("POST", `/registration/teams/${team._id}/invitations`, P[cap], { email: email(who) });
const pending = async (who, team) => ((await call("GET", "/registration/me", P[who])).b.received || []).find((i) => i.status === "Pending" && String(i.team) === String(team._id));
if (t1) {
  for (const who of [1, 2]) { log(`invite P${who + 1} to Pixel Pirates`, await invite(t1, 0, who)); const inv = await pending(who, t1); if (inv) log(`P${who + 1} accepts`, await call("POST", `/registration/invitations/${inv._id}/accept`, P[who], {})); }
  log("Pixel Pirates enter DAT202", await call("POST", `/registration/teams/${t1._id}/enter`, P[0], {}));
}
if (t2) {
  log("invite P5 to Stack Overflowers (stays pending)", await invite(t2, 3, 4));
  log("invite P6 to Stack Overflowers", await invite(t2, 3, 5));
  const inv = await pending(5, t2); if (inv) log("P6 declines", await call("POST", `/registration/invitations/${inv._id}/decline`, P[5], {}));
}

console.log("Schedule (ROB102 is left unscheduled on purpose)");
const owner = { AIW101: org.ayesha, WEB103: org.ayesha, DAT202: org.ayesha, DEMOWAIT: org.hamza, UX301: org.hamza };
const plan = [["AIW101", "HALL1", "2027-01-15", "09:00", "11:00"], ["WEB103", "LAB1", "2027-01-15", "10:00", "12:00"], ["DAT202", "ARENA", "2027-01-16", "10:00", "13:00"], ["DEMOWAIT", "LAB1", "2027-01-16", "14:00", "15:30"], ["UX301", "HALL1", "2027-01-17", "09:30", "11:00"]];
for (const [code, v, day, startTime, endTime] of plan) {
  const e = await ev(code); if (!e) { console.log("  skip", code, "-> event not found"); continue; }
  const cur = (await call("GET", `/program/events/${e._id}/allocation`, owner[code])).b;
  log(`${code} -> ${v} ${day} ${startTime}-${endTime}`, await call("PUT", `/program/events/${e._id}/schedule`, owner[code], { venueId: venue(v), day, startTime, endTime, version: cur.allocation?.version ?? 0 }));
}

console.log("Judges for DAT202");
const judges = (await call("GET", "/program/judges", org.ayesha)).b.judges || [];
const want = ["judge@festival.test", "judge2@festival.test", "judge3@festival.test"].map((m) => judges.find((j) => j.email === m)?._id).filter(Boolean);
log("assign three judges", await call("PUT", `/program/events/${ids.DAT202}/judges`, org.ayesha, { judgeIds: want }));

console.log("Payments (AIW101 charge is 1200: confirmed before the window midpoint)");
const entryOf = async (p, code) => ((await call("GET", "/registration/me", P[p])).b.entries || []).find((x) => x.eventCode === code && x.status === "Confirmed")?._id;
const pay = async (p, ref) => { const id = await entryOf(p, "AIW101"); return id ? call("POST", `/program/entries/${id}/pay`, P[p], { reference: ref }) : { ok: false, b: { message: "no confirmed entry" } }; };
for (const [p, ref] of [[0, "DEMO-REF-001"], [1, "DEMO-REF-002"], [2, "DEMO-REF-003"]]) log(`P${p + 1} pays ${ref}`, await pay(p, ref));
const pays = (await call("GET", "/program/payments?status=Pending", admin)).b.payments || [];
const find = (ref) => pays.find((x) => x.ref === ref)?.id;
if (find("DEMO-REF-001")) log("admin verifies DEMO-REF-001", await call("POST", `/program/payments/${find("DEMO-REF-001")}/verify`, admin, {}));
if (find("DEMO-REF-003")) log("admin rejects DEMO-REF-003", await call("POST", `/program/payments/${find("DEMO-REF-003")}/reject`, admin, { reason: "Reference not found in the payment records." }));
console.log("DEMO-REF-002 is left pending so the admin payment screen has something to decide.\nDone. Demo logins: demo.p1@festival.test ... demo.p8@festival.test, judge2@festival.test, judge3@festival.test (password = SEED_PASSWORD).");
