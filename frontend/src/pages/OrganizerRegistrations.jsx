import React, { useContext, useEffect, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { formatDate } from "../components/EventCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { registrationApi } from "../api.js";
import { useReg, Msg, names } from "../reg.jsx";
export default function OrganizerRegistrations() {
  const { user } = useContext(UserContext);
  const list = useReg("/organizer/events");
  const [id, setId] = useState("");
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);
  const [reasons, setReasons] = useState({});
  const [note, setNote] = useState(null);
  const load = (eventId = id) => eventId && registrationApi("get", `/organizer/events/${eventId}`).then((r) => { setDetail(r.data); setError(null); }).catch((e) => setError({ type: "danger", text: e.response?.data?.message || "Unable to load." }));
  useEffect(() => { setDetail(null); load(id); }, [id]);
  const withdraw = async (entry) => {
    try {
      const r = await registrationApi("post", `/entries/${entry._id}/withdraw`, { reason: reasons[entry._id] || "" });
      setNote({ type: "success", text: r.data.message });
    } catch (e) { setNote({ type: "danger", text: e.response?.data?.message || "Action failed." }); }
    load();
  };
  return (
    <DashboardLayout role="organizer" user={user} title="Registrations" subtitle="Inspect capacity, claims and rosters for your own events.">
      <Msg msg={error || note} />
      <select className="form-select w-auto mb-3" aria-label="Event" value={id} onChange={(e) => setId(e.target.value)}>
        <option value="">Select your event</option>
        {list.data?.events.map((e) => <option key={e._id} value={e._id}>{e.code} · {e.title} ({e.state})</option>)}
      </select>
      {detail && (
        <>
          <p><strong>Capacity</strong> {detail.event.capacity} · <strong>Occupancy</strong> {detail.occupancy} · <strong>Vacancies</strong> {detail.vacancies} · <strong>Queue size</strong> {detail.queueSize}</p>
          <h2>Ordered claims</h2>
          {!detail.claims.length && <p>No waiting claims.</p>}
          <ol>{detail.claims.map((c) => <li key={c._id}>Division {c.division}: {c.teamName ? `${c.teamName} (${names(c.members)})` : names(c.members)} {c.blockedBy.length ? `· blocked by ${c.blockedBy.join(", ")}` : "· eligible"}</li>)}</ol>
          <h2>Entries</h2>
          <div className="table-responsive">
            <table className="table data-table">
              <thead><tr><th>Entry ID</th><th>Status</th><th>Division</th><th>Captain</th><th>Roster</th><th>Submitted</th><th>Confirmed</th><th>Reason</th><th></th></tr></thead>
              <tbody>
                {detail.entries.map((x) => (
                  <tr key={x._id}>
                    <td>{x._id}</td><td>{x.status}</td><td>{x.division}</td><td>{x.captain?.name}</td><td>{names(x.members)}</td>
                    <td>{formatDate(x.submittedAt)}</td><td>{x.confirmedAt ? formatDate(x.confirmedAt) : "-"}</td><td>{x.reason || "-"}</td>
                    <td>{["Confirmed", "Waiting"].includes(x.status) && detail.event.state === "Open" && (
                      <div className="d-flex gap-1">
                        <input className="form-control form-control-sm" aria-label="Reason" placeholder="Reason" value={reasons[x._id] || ""} onChange={(e) => setReasons({ ...reasons, [x._id]: e.target.value })} />
                        <button className="btn btn-outline-soft btn-sm" onClick={() => withdraw(x)}>Withdraw</button>
                      </div>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
