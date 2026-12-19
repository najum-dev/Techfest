import React, { useContext } from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { formatDate } from "../components/EventCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { useReg, Msg, names } from "../reg.jsx";
export default function Registrations() {
  const { user } = useContext(UserContext);
  const { data, msg, run } = useReg("/me");
  return (
    <DashboardLayout role="participant" user={user} title="Registrations" subtitle="Request places, join waiting lists and review your entries.">
      <Msg msg={msg} />
      {data && (
        <>
          <p><strong>Confirmed entries:</strong> {data.allowance.used} of {data.allowance.limit}. <strong>Remaining allowance:</strong> {data.allowance.remaining}.</p>
          <div className="table-responsive">
            <table className="table data-table">
              <thead><tr><th>Code</th><th>Title</th><th>Format</th><th>State</th><th>Capacity</th><th>Occupancy</th><th>Vacancies</th><th>Queue size</th><th>My status</th><th></th></tr></thead>
              <tbody>
                {data.events.map((e) => (
                  <tr key={e._id}>
                    <td>{e.code}</td><td>{e.title}</td><td>{e.format}</td><td>{e.state}</td><td>{e.capacity}</td><td>{e.occupancy}</td><td>{e.vacancies}</td><td>{e.queueSize}</td><td>{e.myStatus}</td>
                    <td>
                      {e.state === "Open" && e.format === "Workshop" && e.entryId && <button className="btn btn-outline-soft btn-sm" onClick={() => run("post", `/entries/${e.entryId}/withdraw`, {})}>Withdraw</button>}
                      {e.state === "Open" && e.format === "Workshop" && !e.entryId && <button className="btn btn-primary btn-sm" onClick={() => run("post", "/entries", { eventId: e._id })}>{e.vacancies > 0 ? "Request Place" : "Join Waiting List"}</button>}
                      {e.state === "Open" && e.format === "Competition" && <Link className="btn btn-outline-soft btn-sm" to="/participant/teams">Teams</Link>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h2>My entries</h2>
          {!data.entries.length && <p>No entries yet.</p>}
          <div className="table-responsive">
            <table className="table data-table">
              <thead><tr><th>Entry ID</th><th>Event</th><th>Roster</th><th>Captain</th><th>Submitted</th><th>Confirmed</th><th>Status</th></tr></thead>
              <tbody>
                {data.entries.map((x) => (
                  <tr key={x._id}>
                    <td>{x._id}</td><td>{x.eventCode}</td><td>{names(x.members)}</td><td>{x.captain?.name}</td>
                    <td>{formatDate(x.submittedAt)}</td><td>{x.confirmedAt ? formatDate(x.confirmedAt) : "-"}</td><td>{x.status}</td>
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
