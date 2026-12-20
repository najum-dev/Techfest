import React, { useContext, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { formatDate } from "../components/EventCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { useProg, Msg } from "../prog.jsx";
export default function AdminOps() {
  const { user } = useContext(UserContext);
  const evs = useProg("/admin/events");
  const [code, setCode] = useState("");
  const [action, setAction] = useState("");
  const aud = useProg(`/admin/audit?${new URLSearchParams({ ...(code && { event: code }), ...(action && { action }) })}`);
  const [cancel, setCancel] = useState({ id: "", reason: "" });
  const json = (v) => (v == null ? "-" : JSON.stringify(v));
  return (
    <DashboardLayout role="admin" user={user} title="Operations" subtitle="Cancel events and trace allocations, payments, cancellations and rulings.">
      <Msg msg={evs.msg || aud.msg} />
      <div className="settings-card mb-3">
        <h3>Cancel event</h3>
        <div className="d-flex gap-2 flex-wrap">
          <select className="form-select w-auto" aria-label="Event" value={cancel.id} onChange={(e) => setCancel({ ...cancel, id: e.target.value })}>
            <option value="">Select published event</option>
            {evs.data?.events.filter((e) => e.published && e.state !== "Cancelled" && !e.attendanceOpen).map((e) => <option key={e._id} value={e._id}>{e.code} · {e.title}</option>)}
          </select>
          <input className="form-control w-auto" aria-label="Reason" placeholder="Reason" value={cancel.reason} onChange={(e) => setCancel({ ...cancel, reason: e.target.value })} />
          <button className="btn btn-outline-soft" disabled={!cancel.id} onClick={async () => { if (await evs.run("post", `/events/${cancel.id}/cancel`, { reason: cancel.reason })) { setCancel({ id: "", reason: "" }); aud.load(); } }}>Cancel Event</button>
        </div>
      </div>
      <h2>Audit trail</h2>
      <div className="d-flex gap-2 flex-wrap mb-3">
        <input className="form-control w-auto" aria-label="Event code" placeholder="Event code" value={code} onChange={(e) => setCode(e.target.value)} />
        <select className="form-select w-auto" aria-label="Action" value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">All actions</option>
          {["allocation", "payment", "refund", "cancellation", "ruling", "publication", "attendance", "expiry", "venue"].map((a) => <option key={a}>{a}</option>)}
        </select>
      </div>
      <div className="table-responsive"><table className="table data-table">
        <thead><tr><th>Festival time</th><th>Actor</th><th>Event</th><th>Action</th><th>Before</th><th>After</th></tr></thead>
        <tbody>{aud.data?.audit.map((a) => <tr key={a._id}><td>{formatDate(a.at)}</td><td>{a.actor}</td><td>{a.eventCode || "-"}</td><td>{a.action}</td><td><small>{json(a.before)}</small></td><td><small>{json(a.after)}</small></td></tr>)}</tbody>
      </table></div>
    </DashboardLayout>
  );
}
