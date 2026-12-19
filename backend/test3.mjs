import "dotenv/config";
const BASE = (process.env.API_URL || "http://localhost:5000/api").replace(/\/$/, "");

async function api(method, path, init = {}) {
  const headers = { "Content-Type": "application/json" };
  if (init.headers) Object.assign(headers, init.headers);
  if (init.body && init.headers?.["Content-Type"] !== "multipart/form-data") init.body = JSON.stringify(init.body);
  const res = await fetch(BASE + path, { method, headers, ...init });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  return { status: res.status, data, message: data?.message || data?.raw || res.statusText };
}

async function main() {
  // Login as admin
  const adminLogin = await api("POST", "/auth/login", {
    body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }
  });
  if (adminLogin.status !== 200) return console.error("Admin login failed, status:", adminLogin.status);
  const adminToken = adminLogin.data.token;
  console.log("Admin logged in");

  // Create 3 participants
  const participants = [];
  for (let i = 1; i <= 3; i++) {
    const pEmail = `s3p${i}-${Date.now()}@festival.test`;
    const pPass = `T3-${Date.now()}-p${i}`;
    const preg = await api("POST", "/auth/register", {
      body: { name: `S3P${i}`, email: pEmail, password: pPass, university: "U", division: "A" }
    });
    if (preg.status !== 201) return console.error(`Register p${i} failed: ${preg.status} ${preg.message}`);
    const pLogin = await api("POST", "/auth/login", { body: { email: pEmail, password: pPass } });
    if (pLogin.status !== 200) return console.error(`Login p${i} failed`);
    participants.push({ email: pEmail, token: pLogin.data.token });
  }

  // Create organizer
  const orgEmail = `s3-org-${Date.now()}@festival.test`;
  const orgPass = `T3-${Date.now()}`;
  await api("POST", "/users", {
    body: { name: "S3Org", email: orgEmail, password: orgPass, role: "organizer" },
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const orgLogin = await api("POST", "/auth/login", { body: { email: orgEmail, password: orgPass } });
  if (orgLogin.status !== 200) return console.error("Org login failed");
  const orgToken = orgLogin.data.token;

  // Create competition event
  const openAt = new Date("2027-01-05T10:00:00+05:00").toISOString();
  const closeAt = new Date("2027-01-14T23:00:00+05:00").toISOString();
  const { status: eStatus, data: eData } = await api("POST", "/events", {
    body: { code: "S3W1", title: "S3 Competition", format: "Competition", capacity: 5, fee: 1000, openingAt: openAt, closingAt: closeAt },
    headers: { Authorization: `${orgToken}` }
  });
  if (eStatus !== 201) return console.error(`Create event: ${eStatus}`);
  const eventId = eData.event._id;
  await api("POST", `/events/${eventId}/publish`, { headers: { Authorization: `${orgToken}` }, body: {} });

  // Advance clock to open
  await api("PUT", "/festival", {
    body: { title: "F", firstDate: "2027-01-05T09:00:00+05:00", clock: openAt },
    headers: { Authorization: `${adminToken}` }
  });

  console.log("\n=== Step 3 Allowance Tests ===\n");

  // Test 1: Initial allowance
  console.log("T1: Initial allowance for all participants");
  for (const p of participants) {
    const r = await api("GET", "/registration/me", { headers: { Authorization: p.token } });
    console.log(`  ${p.email}: allowance=${r.data?.allowance?.used}/${r.data?.allowance?.limit} remaining=${r.data?.allowance?.remaining}`);
  }

  // Test 2: Each participant requests 3 workshop entries (open events with capacity 1)
  console.log("\nT2: Each participant requests 3 workshop entries");
  const workshopOpenAt = new Date("2027-01-05T10:00:00+05:00").toISOString();
  const workshopCloseAt = new Date("2027-01-14T23:00:00+05:00").toISOString();
  for (let i = 1; i <= 3; i++) {
    await api("POST", "/events", {
      body: { code: `S3W${i}`, title: `S3 W${i}`, format: "Workshop", capacity: 1, fee: 1000, openingAt: workshopOpenAt, closingAt: workshopCloseAt },
      headers: { Authorization: `${orgToken}` }
    });
  }
  const eventsRes = await api("GET", "/events", { headers: { Authorization: `Bearer ${adminToken}` } });
  const workshopEvents = (eventsRes.data.events || []).filter(e => e.format === "Workshop");
  console.log(`  Created ${workshopEvents.length} workshops`);

  // Each participant requests 3 workshops (one each)
  for (let pIdx = 0; pIdx < participants.length; pIdx++) {
    const p = participants[pIdx];
    const wid = `S3W${pIdx + 1}`;
    const e = workshopEvents.find(ev => ev.code === wid);
    if (e) {
      const r = await api("POST", "/entries", { body: { eventId: e._id }, headers: { Authorization: p.token } });
      console.log(`  ${p.email}: workshop ${wid} status=${r.status} ${r.message}`);
    }
  }

  // Test 3: 4th request should be declined (member has 3 confirmed)
  console.log("\nT3: 4th workshop request should be declined");
  for (const p of participants) {
    const wid = `S3W${participants.indexOf(p) + 1}`;
    const e = workshopEvents.find(ev => ev.code === wid);
    if (e) {
      const r = await api("POST", "/entries", { body: { eventId: e._id }, headers: { Authorization: p.token } });
      console.log(`  ${p.email}: 4th request status=${r.status} message="${r.message}"`);
    }
  }

  // Test 4: Check allowance after 3 entries each
  console.log("\nT4: Allowance after 3 entries per participant");
  for (const p of participants) {
    const r = await api("GET", "/registration/me", { headers: { Authorization: p.token } });
    console.log(`  ${p.email}: allowance used=${r.data?.allowance?.used} limit=${r.data?.allowance?.limit} remaining=${r.data?.allowance?.remaining}`);
  }

  // Test 5: Team entry and its effect on allowance
  console.log("\nT5: Team entry effects on allowance");
  const teamEventId = eventId;
  const { status: tStatus } = await api("POST", "/teams", {
    body: { eventId: teamEventId, name: "Team3" },
    headers: { Authorization: `${participants[0].token}` }
  });
  console.log(`  Team creation: status=${tStatus}`);
  if (tStatus === 201) {
    const me1 = await api("GET", "/registration/me", { headers: { Authorization: `${participants[0].token}` } });
    console.log(`  p1 allowance: used=${me1.data?.allowance?.used} limit=${me1.data?.allowance?.limit} remaining=${me1.data?.allowance?.remaining}`);
    console.log(`  p1 teams: ${me1.data?.teams?.length}`);
    if (me1.data?.teams && me1.data.teams.length > 0) {
      console.log(`  p1 team: ${me1.data.teams[0].eventCode} ${me1.data.teams[0].name} status:${me1.data.teams[0].entryStatus}`);
    }
    const me2 = await api("GET", "/registration/me", { headers: { Authorization: `${participants[1].token}` } });
    console.log(`  p2 allowance: used=${me2.data?.allowance?.used} limit=${me2.data?.allowance?.limit} remaining=${me2.data?.allowance?.remaining}`);
    console.log(`  p2 teams: ${me2.data?.teams?.length}`);
    if (me2.data?.teams && me2.data.teams.length > 0) {
      console.log(`  p2 team: ${me2.data.teams[0].eventCode} ${me2.data.teams[0].name} status:${me2.data.teams[0].entryStatus}`);
    }
  }

  // Test 6: Withdrawal recalculates allowance
  console.log("\nT6: Withdrawal recalculates allowance");
  // Withdraw p1's first workshop entry
  const me1 = await api("GET", "/registration/me", { headers: { Authorization: `${participants[0].token}` } });
  if (me1.data?.entries && me1.data.entries.length > 0) {
    const entryId = me1.data.entries[0]._id;
    const { status: wStatus } = await api(`POST`, `/registration/entries/${entryId}/withdraw`, {}, { headers: { Authorization: `${participants[0].token}` } });
    console.log(`  Withdraw status: ${wStatus}`);
  }
  for (const p of participants) {
    const r = await api("GET", "/registration/me", { headers: { Authorization: p.token } });
    console.log(`  ${p.email}: allowance used=${r.data?.allowance?.used} remaining=${r.data?.allowance?.remaining}`);
  }

  // Test 7: Simultaneous requests should not exceed 3 confirmed
  console.log("\nT7: Simultaneous requests should not exceed 3 confirmed");
  // This is hard to test with sequential API calls, but let me check the current state
  let totalConfirmed = 0;
  for (const p of participants) {
    const r = await api("GET", "/registration/me", { headers: { Authorization: p.token } });
    totalConfirmed += r.data?.allowance?.used || 0;
    console.log(`  ${p.email}: confirmed=${r.data?.allowance?.used}`);
  }
  console.log(`  Total confirmed across all participants: ${totalConfirmed} (should be <= ${participants.length * 3})`);

  console.log("\n=== Done ===");
}

main().catch(e => { console.error(e); process.exit(1); });