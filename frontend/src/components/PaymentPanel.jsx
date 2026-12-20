import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useProg, Msg, money } from "../prog.jsx";
import { formatDate } from "./EventCard.jsx";
export default function PaymentPanel() {
  const pay = useProg("/payments?status=Pending");
  const evs = useProg("/admin/events");
  const [reasons, setReasons] = useState({});
  const [cancel, setCancel] = useState({ id: "", reason: "" });
  const cancellable = (evs.data?.events || []).filter((e) => e.published && e.state !== "Cancelled" && !e.attendanceOpen);
  return (
    <section className="settings-card" id="payments">
      <div className="panel-heading">
        <div>
          <h2>Payment Management</h2>
          <p>Verify or reject pending payments, recording a reason for rejection.</p>
        </div>
        <Link className="btn btn-outline-soft btn-sm" to="/admin/finance">Open Finance</Link>
      </div>
      <Msg msg={pay.msg || evs.msg} />
      <h3>Pending Payments</h3>
      {pay.data && !pay.data.payments.length && <p>No payments are awaiting a decision.</p>}
      {!!pay.data?.payments.length && (
        <div className="table-responsive">
          <table className="table data-table">
            <thead><tr><th>Event</th><th>Payer</th><th>Reference</th><th>Amount</th><th>Submitted</th><th>Decision</th></tr></thead>
            <tbody>
              {pay.data.payments.map((p) => (
                <tr key={p.id}>
                  <td>{p.eventCode}</td><td>{p.payer}</td><td>{p.ref}</td><td>{money(p.amount)}</td><td>{formatDate(p.at)}</td>
                  <td>
                    <div className="d-flex gap-1 flex-wrap">
                      <button className="btn btn-primary btn-sm" onClick={() => pay.run("post", `/payments/${p.id}/verify`, {})}>Verify</button>
                      <input className="form-control form-control-sm w-auto" aria-label="Reason" placeholder="Reason" value={reasons[p.id] || ""} onChange={(e) => setReasons({ ...reasons, [p.id]: e.target.value })} />
                      <button className="btn btn-outline-soft btn-sm" onClick={() => pay.run("post", `/payments/${p.id}/reject`, { reason: reasons[p.id] || "" })}>Reject</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h3 className="mt-4">Cancel Event</h3>
      <p>Cancellation releases the venue, judges and active entries, and makes verified payments fully refundable.</p>
      <div className="d-flex gap-2 flex-wrap">
        <select className="form-select w-auto" aria-label="Event to cancel" value={cancel.id} onChange={(e) => setCancel({ ...cancel, id: e.target.value })}>
          <option value="">Select event to cancel</option>
          {cancellable.map((e) => <option key={e._id} value={e._id}>{e.code} · {e.title}</option>)}
        </select>
        <input className="form-control w-auto" aria-label="Cancellation reason" placeholder="Reason" value={cancel.reason} onChange={(e) => setCancel({ ...cancel, reason: e.target.value })} />
        <button className="btn btn-outline-soft" disabled={!cancel.id} onClick={async () => { if (await evs.run("post", `/events/${cancel.id}/cancel`, { reason: cancel.reason })) setCancel({ id: "", reason: "" }); }}>Cancel Event</button>
      </div>
    </section>
  );
}
