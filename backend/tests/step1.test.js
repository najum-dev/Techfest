import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";

const BASE = (process.env.API_URL || "http://localhost:5000/api").replace(/\/$/, "");

async function api(method, path, { token, body } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { status: response.status, data, message: data?.message };
}

const STATUSES = new Set(["None", "Confirmed", "Waiting", "Withdrawn", "Expired"]);
const metric = (event) => ({
  capacity: event.capacity,
  occupancy: event.occupancy,
  vacancies: event.vacancies,
  queueSize: event.queueSize,
  myStatus: event.myStatus,
});

test("Step 1 requirement API checks", async (t) => {
  const health = await api("GET", "/health");
  assert.equal(health.status, 200, "API is not running on " + BASE);

  const runTag = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
    .replace(/[^a-z0-9]/g, "")
    .slice(-8);
  const runId = runTag.toLowerCase();
  const codeTag = runTag.toUpperCase();

  const adminLogin = await api("POST", "/auth/login", {
    body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
  });
  assert.equal(adminLogin.status, 200, `Admin login failed: ${adminLogin.message}`);
  const adminToken = adminLogin.data.token;

  async function createRole(role, label) {
    const email = `step1-${label}-${runId}@festival.test`;
    const password = `TestPass-${runId}-${label}`;
    const created = await api("POST", "/users", {
      token: adminToken,
      body: { name: `Step1 ${label}`, email, password, role },
    });
    assert.equal(created.status, 201, `Create ${role} failed: ${created.message}`);
    const logged = await api("POST", "/auth/login", { body: { email, password } });
    assert.equal(logged.status, 200, `${role} login failed: ${logged.message}`);
    return { email, token: logged.data.token, user: logged.data.user };
  }

  async function createParticipant(label) {
    const email = `step1-${label}-${runId}@festival.test`;
    const password = `TestPass-${runId}-${label}`;
    const registered = await api("POST", "/auth/register", {
      body: {
        name: `Step1 ${label}`,
        email,
        password,
        university: "Step1 University",
        division: "A",
      },
    });
    assert.equal(registered.status, 201, `Register ${label} failed: ${registered.message}`);
    const logged = await api("POST", "/auth/login", { body: { email, password } });
    assert.equal(logged.status, 200, `${label} login failed: ${logged.message}`);
    return { email, password, token: logged.data.token, user: logged.data.user };
  }

  const organizer = await createRole("organizer", "org");
  const judge = await createRole("judge", "judge");
  const [p1, p2, p3] = await Promise.all([
    createParticipant("p1"),
    createParticipant("p2"),
    createParticipant("p3"),
  ]);

  const festivalBefore = await api("GET", "/festival");
  assert.equal(festivalBefore.status, 200);
  const festival = festivalBefore.data.festival;
  const openAt = new Date("2027-01-05T10:00:00+05:00").toISOString();
  const closeJan6 = new Date("2027-01-06T12:00:00+05:00").toISOString();
  const closeJan5 = new Date("2027-01-05T12:00:00+05:00").toISOString();
  const closeJan14 = new Date("2027-01-14T23:00:00+05:00").toISOString();
  assert.ok(
    +new Date(festival.clock) < +new Date(openAt),
    "Seed the database before running these tests (festival clock is expected at 2027-01-05 09:00 PKT).",
  );

  async function createPublishedEvent(spec) {
    const created = await api("POST", "/events", {
      token: organizer.token,
      body: {
        code: spec.code,
        title: spec.title,
        description: `Step 1 test event for ${spec.title}.`,
        format: spec.format || "Workshop",
        capacity: spec.capacity,
        fee: spec.fee,
        openingAt: spec.openingAt,
        closingAt: spec.closingAt,
      },
    });
    assert.equal(created.status, 201, `Create ${spec.code} failed: ${created.message}`);
    const eventId = created.data.event._id;
    const published = await api("POST", `/events/${eventId}/publish`, {
      token: organizer.token,
      body: {},
    });
    assert.equal(published.status, 200, `Publish ${spec.code} failed: ${published.message}`);
    return { ...spec, _id: eventId };
  }

  const specs = [
    { key: "wfull", code: `S1${codeTag}WF`, title: `Step1 Full A ${runId}`, capacity: 1, fee: 3500, closingAt: closeJan6 },
    { key: "wfull2", code: `S1${codeTag}WG`, title: `Step1 Full B ${runId}`, capacity: 1, fee: 3501, closingAt: closeJan6 },
    { key: "wclose", code: `S1${codeTag}WC`, title: `Step1 Closing ${runId}`, capacity: 5, fee: 3502, closingAt: closeJan5 },
    { key: "wlong1", code: `S1${codeTag}W1`, title: `Step1 Long 1 ${runId}`, capacity: 5, fee: 3503, closingAt: closeJan14 },
    { key: "wlong2", code: `S1${codeTag}W2`, title: `Step1 Long 2 ${runId}`, capacity: 5, fee: 3504, closingAt: closeJan14 },
    { key: "wconc", code: `S1${codeTag}W3`, title: `Step1 Long 3 ${runId}`, capacity: 5, fee: 3505, closingAt: closeJan14 },
    { key: "cteam", code: `S1${codeTag}CT`, title: `Step1 Team ${runId}`, format: "Competition", capacity: 4, fee: 3506, closingAt: closeJan14 },
  ];
  const ev = {};
  for (const spec of specs) {
    ev[spec.key] = await createPublishedEvent({ ...spec, openingAt: openAt });
  }

  async function setClock(iso) {
    const current = await api("GET", "/festival");
    const updated = await api("PUT", "/festival", {
      token: adminToken,
      body: {
        title: current.data.festival.title,
        firstDate: current.data.festival.firstDate,
        clock: new Date(iso).toISOString(),
      },
    });
    assert.equal(updated.status, 200, `Advance clock failed: ${updated.message}`);
    return updated.data.festival;
  }

  await setClock("2027-01-05T11:00:00+05:00");

  async function listAll(token) {
    const first = await api("GET", "/events?page=1", { token });
    assert.equal(first.status, 200, `List events failed: ${first.message}`);
    const pages = first.data.pages;
    const rest = await Promise.all(
      Array.from({ length: pages - 1 }, (_, index) =>
        api("GET", `/events?page=${index + 2}`, { token }),
      ),
    );
    const rows = [...first.data.events];
    for (const response of rest) {
      assert.equal(response.status, 200, `List events failed: ${response.message}`);
      rows.push(...response.data.events);
    }
    return rows;
  }

  async function detailOf(token, eventId) {
    const response = await api("GET", `/events/${eventId}`, { token });
    assert.equal(response.status, 200, `Event details failed: ${response.message}`);
    return response.data.event;
  }

  async function meOf(token) {
    const response = await api("GET", "/registration/me", { token });
    assert.equal(response.status, 200, `Participant dashboard API failed: ${response.message}`);
    return response.data;
  }

  const requestEntry = (token, eventId) =>
    api("POST", "/registration/entries", { token, body: { eventId } });

  async function agreementSnapshot(participant) {
    const [list, me] = await Promise.all([listAll(participant.token), meOf(participant.token)]);
    const listById = new Map(list.map((event) => [String(event._id), event]));
    const meById = new Map(me.events.map((event) => [String(event._id), event]));
    assert.deepEqual(
      [...listById.keys()].sort(),
      [...meById.keys()].sort(),
      "Participant event list and dashboard API must contain the same events",
    );
    const ids = [...listById.keys()].sort();
    const details = await Promise.all(
      ids.map((id) => detailOf(participant.token, id)),
    );
    const detailById = new Map(details.map((event) => [String(event._id), event]));
    const snapshot = {};
    for (const id of ids) {
      const listEvent = listById.get(id);
      const meEvent = meById.get(id);
      const detailEvent = detailById.get(id);
      for (const [source, row] of [
        ["list", listEvent],
        ["details", detailEvent],
        ["dashboard", meEvent],
      ]) {
        assert.ok(
          STATUSES.has(row.myStatus),
          `${source} ${row.code}: unexpected myStatus ${row.myStatus}`,
        );
        assert.ok(Number.isInteger(row.occupancy) && row.occupancy >= 0);
        assert.equal(
          row.vacancies,
          row.capacity - row.occupancy,
          `${source} ${row.code}: vacancies must equal capacity minus confirmed`,
        );
        assert.ok(Number.isInteger(row.queueSize) && row.queueSize >= 0);
      }
      assert.deepEqual(
        metric(listEvent),
        metric(detailEvent),
        `List and details disagree for ${listEvent.code}`,
      );
      assert.deepEqual(
        metric(listEvent),
        metric(meEvent),
        `List and dashboard API disagree for ${listEvent.code}`,
      );
      snapshot[listEvent.code] = metric(listEvent);
    }
    return snapshot;
  }

  const initialEvents = await listAll(p1.token);
  const seededByCode = (code) => {
    const found = initialEvents.find((event) => event.code === code);
    assert.ok(found, `Seeded event ${code} not found; run the seed script first.`);
    return found;
  };
  const aiw101 = seededByCode("AIW101");
  const ux301 = seededByCode("UX301");
  const web103 = seededByCode("WEB103");

  let fullWaitingResponse;
  let limitWaitingResponse;

  await t.test(
    "Sentence 1 — participants enter workshops individually and competitions as teams",
    async () => {
      const individual = await requestEntry(p1.token, aiw101._id);
      assert.equal(individual.status, 201, individual.message);
      assert.equal(individual.data.entry.kind, "workshop");
      assert.equal(individual.data.entry.status, "Confirmed");
      assert.equal(individual.data.entry.members.length, 1);
      assert.equal(String(individual.data.entry.members[0]), String(p1.user.id));

      const competitionAsIndividual = await requestEntry(p1.token, ev.cteam._id);
      assert.equal(competitionAsIndividual.status, 409);
      assert.match(competitionAsIndividual.message, /competition|team/i);
      const p1Me = await meOf(p1.token);
      assert.equal(
        p1Me.entries.filter((entry) => String(entry.event) === String(ev.cteam._id)).length,
        0,
      );

      const teamName = `Step1 Team ${runId}`;
      const formed = await api("POST", "/registration/teams", {
        token: p2.token,
        body: { name: teamName, eventId: ev.cteam._id },
      });
      assert.equal(formed.status, 201, formed.message);
      const teamId = formed.data.team._id;

      const invited = await api("POST", `/registration/teams/${teamId}/invitations`, {
        token: p2.token,
        body: { email: p3.email },
      });
      assert.equal(invited.status, 201, invited.message);
      const invitationId = invited.data.invitation._id;

      const accepted = await api("POST", `/registration/invitations/${invitationId}/accept`, {
        token: p3.token,
        body: {},
      });
      assert.equal(accepted.status, 200, accepted.message);

      const entered = await api("POST", `/registration/teams/${teamId}/enter`, {
        token: p2.token,
        body: {},
      });
      assert.equal(entered.status, 201, entered.message);
      assert.equal(entered.data.entry.kind, "team");
      assert.equal(entered.data.entry.status, "Confirmed");
      assert.equal(entered.data.entry.members.length, 2);
      const memberIds = entered.data.entry.members.map(String).sort();
      assert.deepEqual(memberIds, [String(p2.user.id), String(p3.user.id)].sort());
    },
  );

  await t.test(
    "Sentence 2 — each entry occupies one place in its event",
    async () => {
      const first = await requestEntry(p1.token, ev.wfull._id);
      assert.equal(first.status, 201, first.message);
      assert.equal(first.data.entry.status, "Confirmed");

      const afterFirst = await detailOf(p1.token, ev.wfull._id);
      assert.equal(afterFirst.capacity, 1);
      assert.equal(afterFirst.occupancy, 1);
      assert.equal(afterFirst.vacancies, 0);
      assert.equal(afterFirst.queueSize, 0);
      assert.equal(afterFirst.myStatus, "Confirmed");

      const second = await requestEntry(p2.token, ev.wfull._id);
      assert.equal(second.status, 201, second.message);
      assert.equal(second.data.entry.status, "Waiting");
      fullWaitingResponse = second;

      const afterSecond = await detailOf(p1.token, ev.wfull._id);
      assert.equal(afterSecond.occupancy, 1, "A waiting entry must not occupy a place");
      assert.equal(afterSecond.vacancies, 0);
      assert.equal(afterSecond.queueSize, 1);
    },
  );

  await t.test(
    "Sentence 3 — see vacancies/queue/status, request/join waiting, review confirmations and allowance",
    async () => {
      // Open request and full-event waiting request from Sentence 2.
      assert.equal(fullWaitingResponse.status, 201);
      assert.equal(fullWaitingResponse.data.entry.status, "Waiting");
      const full = await detailOf(p2.token, ev.wfull._id);
      assert.equal(full.state, "Open");
      assert.equal(full.occupancy, 1);
      assert.equal(full.vacancies, 0);
      assert.equal(full.queueSize, 1);
      assert.equal(full.myStatus, "Waiting");

      // Upcoming and Closed events reject requests without changing data.
      const [p3Before, beforeUx, beforeWeb] = await Promise.all([
        meOf(p3.token),
        detailOf(p3.token, ux301._id),
        detailOf(p3.token, web103._id),
      ]);
      assert.equal(beforeUx.state, "Upcoming");
      assert.equal(beforeWeb.state, "Closed");
      const upcoming = await requestEntry(p3.token, ux301._id);
      assert.equal(upcoming.status, 409);
      assert.match(upcoming.message, /not open/i);
      const closed = await requestEntry(p3.token, web103._id);
      assert.equal(closed.status, 409);
      assert.match(closed.message, /not open/i);
      const [p3AfterReject, afterUx, afterWeb] = await Promise.all([
        meOf(p3.token),
        detailOf(p3.token, ux301._id),
        detailOf(p3.token, web103._id),
      ]);
      assert.equal(p3AfterReject.entries.length, p3Before.entries.length);
      assert.equal(afterUx.myStatus, "None");
      assert.equal(afterUx.occupancy, beforeUx.occupancy);
      assert.equal(afterUx.vacancies, beforeUx.vacancies);
      assert.equal(afterUx.queueSize, beforeUx.queueSize);
      assert.equal(afterWeb.myStatus, "None");
      assert.equal(afterWeb.occupancy, beforeWeb.occupancy);
      assert.equal(afterWeb.vacancies, beforeWeb.vacancies);
      assert.equal(afterWeb.queueSize, beforeWeb.queueSize);

      // Only participants can request.
      const rolesBefore = await detailOf(p1.token, ev.wlong1._id);
      const attempts = [
        ["anonymous", null, 401],
        ["organizer", organizer.token, 403],
        ["judge", judge.token, 403],
        ["admin", adminToken, 403],
      ];
      for (const [label, token, expected] of attempts) {
        const response = await requestEntry(token, ev.wlong1._id);
        assert.equal(response.status, expected, `${label}: ${response.message}`);
        assert.ok(response.message && response.message.length > 4, `${label} needs a clear reason`);
      }
      const [rolesAfter, p1MeRoles] = await Promise.all([
        detailOf(p1.token, ev.wlong1._id),
        meOf(p1.token),
      ]);
      assert.deepEqual(metric(rolesAfter), metric(rolesBefore));
      assert.equal(
        p1MeRoles.entries.filter((entry) => String(entry.event) === String(ev.wlong1._id)).length,
        0,
      );

      // Duplicate active requests are rejected.
      const duplicateConfirmed = await requestEntry(p1.token, aiw101._id);
      assert.equal(duplicateConfirmed.status, 409);
      const duplicateWaiting = await requestEntry(p2.token, ev.wfull._id);
      assert.equal(duplicateWaiting.status, 409);
      const [a, b] = await Promise.all([
        requestEntry(p1.token, ev.wconc._id),
        requestEntry(p1.token, ev.wconc._id),
      ]);
      assert.deepEqual([a.status, b.status].sort(), [201, 409]);
      const [p1MeDup, p2MeDup] = await Promise.all([meOf(p1.token), meOf(p2.token)]);
      const activeAiw = p1MeDup.entries.filter(
        (entry) =>
          String(entry.event) === String(aiw101._id) &&
          ["Confirmed", "Waiting"].includes(entry.status),
      );
      assert.equal(activeAiw.length, 1);
      const activeFull = p2MeDup.entries.filter(
        (entry) =>
          String(entry.event) === String(ev.wfull._id) &&
          ["Confirmed", "Waiting"].includes(entry.status),
      );
      assert.equal(activeFull.length, 1);
      assert.equal(activeFull[0].status, "Waiting");
      const activeConc = p1MeDup.entries.filter(
        (entry) =>
          String(entry.event) === String(ev.wconc._id) &&
          ["Confirmed", "Waiting"].includes(entry.status),
      );
      assert.equal(activeConc.length, 1);
      assert.equal(activeConc[0].status, "Confirmed");

      // List, details, dashboard and API agree before and after refresh.
      const first = await agreementSnapshot(p1);
      const second = await agreementSnapshot(p1);
      assert.deepEqual(second, first);
      const p2First = await agreementSnapshot(p2);
      const p2Second = await agreementSnapshot(p2);
      assert.deepEqual(p2Second, p2First);
      assert.equal(first[aiw101.code].myStatus, "Confirmed");
      assert.equal(first[ev.wfull.code].myStatus, "Confirmed");
      assert.equal(first[ev.wfull.code].vacancies, 0);
      assert.equal(first[ev.wfull.code].queueSize, 1);
      assert.equal(p2First[ev.wfull.code].myStatus, "Waiting");
      assert.equal(p2First[ev.wfull.code].queueSize, 1);
      assert.equal(first[ev.wclose.code].myStatus, "None");
      assert.equal(p2First[web103.code].myStatus, "None");

      // Participant dashboard API review: confirmations, waiting and allowance.
      const p1Me = await meOf(p1.token);
      assert.equal(p1Me.allowance.limit, 3);
      assert.equal(p1Me.allowance.used, 3);
      assert.equal(p1Me.allowance.remaining, 0);
      assert.equal(
        p1Me.entries.filter((entry) => entry.status === "Confirmed").length,
        3,
      );
      const p2Me = await meOf(p2.token);
      assert.equal(p2Me.allowance.used, 1);
      assert.equal(p2Me.allowance.remaining, 2);
      assert.ok(p2Me.entries.some((entry) => entry.status === "Waiting"));
      assert.ok(p2Me.entries.some((entry) => entry.status === "Confirmed"));
    },
  );

  await t.test(
    "Sentence 6 — waiting consumes no allowance",
    async () => {
      const p2Before = await meOf(p2.token);
      assert.equal(p2Before.allowance.used, 1);
      assert.equal(p2Before.allowance.remaining, 2);
      assert.ok(
        p2Before.entries.some(
          (entry) =>
            String(entry.event) === String(ev.wfull._id) && entry.status === "Waiting",
        ),
      );

      const p2ConfirmFullB = await requestEntry(p2.token, ev.wfull2._id);
      assert.equal(p2ConfirmFullB.status, 201, p2ConfirmFullB.message);
      assert.equal(p2ConfirmFullB.data.entry.status, "Confirmed");
      const p2AfterConfirm = await meOf(p2.token);
      assert.equal(p2AfterConfirm.allowance.used, 2);
      assert.equal(p2AfterConfirm.allowance.remaining, 1);

      const p1Before = await meOf(p1.token);
      assert.equal(p1Before.allowance.used, 3);
      assert.equal(p1Before.allowance.remaining, 0);
      const p1Wait = await requestEntry(p1.token, ev.wfull2._id);
      assert.equal(p1Wait.status, 201, p1Wait.message);
      assert.equal(p1Wait.data.entry.status, "Waiting");
      limitWaitingResponse = p1Wait;
      const p1After = await meOf(p1.token);
      assert.equal(p1After.allowance.used, 3, "Waiting must not consume allowance");
      assert.equal(p1After.allowance.remaining, 0);
      assert.ok(
        p1After.entries.some(
          (entry) =>
            String(entry.event) === String(ev.wfull2._id) && entry.status === "Waiting",
        ),
      );
      const fullB = await detailOf(p1.token, ev.wfull2._id);
      assert.equal(fullB.state, "Open");
      assert.equal(fullB.vacancies, 0);
      assert.equal(fullB.queueSize, 1);
    },
  );

  await t.test(
    "Sentence 4 — up to 3 confirmed entries including closed events; free 4th place declined",
    async () => {
      const p3Before = await meOf(p3.token);
      assert.equal(p3Before.allowance.used, 1);
      assert.equal(p3Before.allowance.remaining, 2);

      const long1 = await requestEntry(p3.token, ev.wlong1._id);
      assert.equal(long1.status, 201, long1.message);
      assert.equal(long1.data.entry.status, "Confirmed");
      const closeEvent = await requestEntry(p3.token, ev.wclose._id);
      assert.equal(closeEvent.status, 201, closeEvent.message);
      assert.equal(closeEvent.data.entry.status, "Confirmed");
      const p3AtLimit = await meOf(p3.token);
      assert.equal(p3AtLimit.allowance.used, 3);
      assert.equal(p3AtLimit.allowance.remaining, 0);

      await setClock("2027-01-06T13:00:00+05:00");

      const closedDetail = await detailOf(p3.token, ev.wclose._id);
      assert.equal(closedDetail.state, "Closed");
      assert.equal(closedDetail.myStatus, "Confirmed");
      const p3AfterClose = await meOf(p3.token);
      assert.equal(p3AfterClose.allowance.used, 3, "Confirmed entries in closed events still count");
      assert.equal(p3AfterClose.allowance.remaining, 0);
      assert.equal(
        p3AfterClose.entries.find(
          (entry) => String(entry.event) === String(ev.wclose._id),
        ).status,
        "Confirmed",
      );

      const freeBefore = await detailOf(p3.token, ev.wlong2._id);
      assert.equal(freeBefore.state, "Open");
      assert.ok(freeBefore.vacancies > 0, "The 4th event must have a free place");
      const declined = await requestEntry(p3.token, ev.wlong2._id);
      assert.equal(declined.status, 409);
      assert.match(declined.message, /3|limit/i);
      const [freeAfter, p3After] = await Promise.all([
        detailOf(p3.token, ev.wlong2._id),
        meOf(p3.token),
      ]);
      assert.equal(freeAfter.myStatus, "None");
      assert.deepEqual(metric(freeAfter), metric(freeBefore));
      assert.equal(p3After.allowance.used, 3);
      assert.equal(p3After.allowance.remaining, 0);
      assert.equal(
        p3After.entries.filter(
          (entry) => String(entry.event) === String(ev.wlong2._id),
        ).length,
        0,
      );
    },
  );

  await t.test(
    "Sentence 5 — full event stays open for waiting requests until closing, then expires/rejects",
    async () => {
      assert.equal(fullWaitingResponse.status, 201);
      assert.equal(fullWaitingResponse.data.entry.status, "Waiting");
      assert.equal(limitWaitingResponse.status, 201);
      assert.equal(limitWaitingResponse.data.entry.status, "Waiting");

      const [fullDetail, fullBDetail] = await Promise.all([
        detailOf(p2.token, ev.wfull._id),
        detailOf(p1.token, ev.wfull2._id),
      ]);
      assert.equal(fullDetail.state, "Closed");
      assert.equal(fullDetail.myStatus, "Expired");
      assert.equal(fullDetail.queueSize, 0);
      assert.equal(fullDetail.occupancy, 1);
      assert.equal(fullDetail.vacancies, 0);
      assert.equal(fullBDetail.state, "Closed");
      assert.equal(fullBDetail.myStatus, "Expired");
      assert.equal(fullBDetail.queueSize, 0);
      assert.equal(fullBDetail.occupancy, 1);
      assert.equal(fullBDetail.vacancies, 0);

      const [p2Me, p1Me] = await Promise.all([meOf(p2.token), meOf(p1.token)]);
      assert.equal(
        p2Me.entries.find((entry) => String(entry.event) === String(ev.wfull._id)).status,
        "Expired",
      );
      assert.equal(
        p1Me.entries.find((entry) => String(entry.event) === String(ev.wfull2._id)).status,
        "Expired",
      );
      assert.equal(p1Me.allowance.used, 3);
      assert.equal(p1Me.allowance.remaining, 0);

      const beforeReject = await detailOf(p3.token, ev.wfull._id);
      const late = await requestEntry(p3.token, ev.wfull._id);
      assert.equal(late.status, 409);
      assert.match(late.message, /not open/i);
      const afterReject = await detailOf(p3.token, ev.wfull._id);
      assert.deepEqual(metric(afterReject), metric(beforeReject));
    },
  );

  await t.test(
    "Withdrawn status — withdrawal releases the confirmed place and allowance across views",
    async () => {
      const p2Before = await meOf(p2.token);
      const teamEntry = p2Before.entries.find(
        (entry) =>
          String(entry.event) === String(ev.cteam._id) && entry.status === "Confirmed",
      );
      assert.ok(teamEntry, "Expected p2 to hold the confirmed team entry");
      assert.equal(p2Before.allowance.used, 2);
      assert.equal(p2Before.allowance.remaining, 1);
      const beforeDetail = await detailOf(p2.token, ev.cteam._id);
      assert.equal(beforeDetail.state, "Open");
      assert.equal(beforeDetail.occupancy, 1);
      assert.equal(beforeDetail.vacancies, 3);
      assert.equal(beforeDetail.queueSize, 0);
      assert.equal(beforeDetail.myStatus, "Confirmed");

      const withdrawn = await api(
        "POST",
        `/registration/entries/${teamEntry._id}/withdraw`,
        { token: p2.token, body: {} },
      );
      assert.equal(withdrawn.status, 200, withdrawn.message);
      assert.match(withdrawn.message, /withdrawn/i);

      const [p2After, p3After, afterDetail, afterList] = await Promise.all([
        meOf(p2.token),
        meOf(p3.token),
        detailOf(p2.token, ev.cteam._id),
        listAll(p2.token),
      ]);
      assert.equal(p2After.allowance.used, 1);
      assert.equal(p2After.allowance.remaining, 2);
      assert.equal(
        p2After.entries.find((entry) => String(entry._id) === String(teamEntry._id)).status,
        "Withdrawn",
      );
      assert.equal(
        p2After.events.find((event) => String(event._id) === String(ev.cteam._id)).myStatus,
        "Withdrawn",
      );
      assert.equal(
        p3After.entries.find((entry) => String(entry._id) === String(teamEntry._id)).status,
        "Withdrawn",
      );
      assert.equal(p3After.allowance.used, 2);
      assert.equal(p3After.allowance.remaining, 1);

      assert.equal(afterDetail.occupancy, 0);
      assert.equal(afterDetail.vacancies, 4);
      assert.equal(afterDetail.queueSize, 0);
      assert.equal(afterDetail.myStatus, "Withdrawn");
      const listEvent = afterList.find((event) => String(event._id) === String(ev.cteam._id));
      assert.ok(listEvent);
      assert.deepEqual(metric(listEvent), metric(afterDetail));
      const p2Event = p2After.events.find((event) => String(event._id) === String(ev.cteam._id));
      assert.deepEqual(metric(p2Event), metric(afterDetail));
    },
  );
});
