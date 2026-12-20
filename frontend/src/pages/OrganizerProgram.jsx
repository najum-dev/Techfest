import React, { useContext, useEffect, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { handleGetMyEventsFunction } from "../api.js";
import { useProg, Msg, Conflicts, slots } from "../prog.jsx";
export default function OrganizerProgram() {
  const { user } = useContext(UserContext);
  const [mine, setMine] = useState([]);
  const [id, setId] = useState("");
  useEffect(() => { handleGetMyEventsFunction().then((r) => setMine(r.data.events)).catch(() => {}); }, []);
  const al = useProg(id ? `/events/${id}/allocation` : null);
  const att = useProg(id ? `/events/${id}/attendance` : null);
  const venues = useProg("/venues");
  const judges = useProg("/judges");
  const [f, setF] = useState({ venueId: "", day: "", startTime: "09:00", endTime: "10:00" });
  const [jd, setJd] = useState(["", "", ""]);
  const d = al.data, a = d?.allocation;
  const msg = al.msg || att.msg;
  const act = async (method, p, body) => { const r = await al.run(method, p, body); await att.load(); return r; };
  useEffect(() => { if (a) setF((x) => ({ ...x, venueId: a.venueId || x.venueId, day: a.day || d.days[0], startTime: a.startTime || x.startTime, endTime: a.endTime || x.endTime })); }, [a?.version, d?.event._id]);
  useEffect(() => { setJd(d?.judges.length === 3 ? d.judges.map((j) => j._id) : ["", "", ""]); }, [d?.judges.length, d?.event._id]);
  return (
    <DashboardLayout role="organizer" user={user} title="Program" subtitle="Schedule your events, assign judges, take attendance and publish results.">
      <Msg msg={msg} /><Conflicts list={al.conflicts} />
      <select className="form-select w-auto mb-3" aria-label="Event" value={id} onChange={(e) => setId(e.target.value)}>
        <option value="">Select your event</option>{mine.map((e) => <option key={e._id} value={e._id}>{e.code} · {e.title}</option>)}
      </select>
      {d && (
        <>
          <div className="settings-card mb-3">
            <h3>Current allocation</h3>
            <p>{a.scheduled ? `${a.venueName} (${a.venue}) · ${a.day} ${a.startTime}-${a.endTime}` : "Unscheduled"} · version {a.version} · seats needed {d.seatsNeeded}</p>
            {d.event.cancelled ? <p>This event is cancelled.</p> : d.attendanceOpen ? <p>Attendance is open: the session is fixed.</p> : (
              <div className="d-flex gap-2 flex-wrap">
                <select className="form-select w-auto" aria-label="Venue" value={f.venueId} onChange={(e) => setF({ ...f, venueId: e.target.value })}>
                  <option value="">Venue</option>{venues.data?.venues.map((v) => <option key={v._id} value={v._id}>{v.code} · {v.seats} seats</option>)}
                </select>
                <select className="form-select w-auto" aria-label="Day" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })}>{d.days.map((x, i) => <option key={x} value={x}>Day {i + 1} · {x}</option>)}</select>
                <select className="form-select w-auto" aria-label="Start" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })}>{slots.map((s) => <option key={s}>{s}</option>)}</select>
                <select className="form-select w-auto" aria-label="End" value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })}>{slots.map((s) => <option key={s}>{s}</option>)}</select>
                <button className="btn btn-primary" onClick={() => act("put", `/events/${id}/schedule`, { ...f, version: a.version })}>{a.scheduled ? "Move Session" : "Allocate"}</button>
              </div>
            )}
          </div>
          {d.event.format === "Competition" && (
            <div className="settings-card mb-3">
              <h3>Judges</h3>
              {d.judgesLocked ? <p>Fixed: {d.judges.map((j) => j.name).join(", ")}</p> : (
                <div className="d-flex gap-2 flex-wrap">
                  {jd.map((v, i) => (
                    <select key={i} className="form-select w-auto" aria-label={`Judge ${i + 1}`} value={v} onChange={(e) => setJd(jd.map((x, k) => (k === i ? e.target.value : x)))}>
                      <option value="">Judge {i + 1}</option>{judges.data?.judges.map((j) => <option key={j._id} value={j._id}>{j.name}</option>)}
                    </select>
                  ))}
                  <button className="btn btn-primary" onClick={() => act("put", `/events/${id}/judges`, { judgeIds: jd.filter(Boolean) })}>Assign Judges</button>
                </div>
              )}
            </div>
          )}
          <div className="settings-card mb-3">
            <h3>Attendance</h3>
            {!d.attendanceOpen && <button className="btn btn-outline-soft" onClick={() => act("post", `/events/${id}/attendance/open`, {})}>Open Attendance</button>}
            {d.attendanceOpen && att.data && (
              <>
                {att.data.entries.map((en) => (
                  <div key={en.entryId} className="mb-2">
                    <strong>{en.teamName || "Workshop entry"}</strong> · {en.settled ? "settled" : "not settled"}{en.qualification && en.qualification !== "Pending" ? ` · ${en.qualification}${en.reason ? `: ${en.reason}` : ""}` : ""}
                    {en.members.map((m) => (
                      <div key={m.id} className="d-flex gap-2 align-items-center">
                        <span>{m.name}: {m.present === null ? "no decision" : m.present ? "present" : "absent"}</span>
                        {!att.data.final && <>
                          <button className="btn btn-outline-soft btn-sm" onClick={() => act("post", `/events/${id}/attendance/mark`, { entryId: en.entryId, userId: m.id, present: true })}>Present</button>
                          <button className="btn btn-outline-soft btn-sm" onClick={() => act("post", `/events/${id}/attendance/mark`, { entryId: en.entryId, userId: m.id, present: false })}>Absent</button>
                        </>}
                      </div>
                    ))}
                  </div>
                ))}
                {!att.data.final ? <button className="btn btn-primary" onClick={() => act("post", `/events/${id}/attendance/final`, {})}>Finalize Attendance</button> : <p>Attendance is final.</p>}
              </>
            )}
          </div>
          {d.event.format === "Competition" && d.attendanceFinal && (
            <div className="settings-card">
              <h3>Results</h3>
              {d.resultsPublished ? <p>Results are published.</p> : <button className="btn btn-primary" onClick={() => act("post", `/events/${id}/publish-results`, {})}>Publish Results</button>}
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
