import React, { useContext, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { formatDate } from "../components/EventCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { useProg, Msg, money } from "../prog.jsx";
export default function FinancialReports() {
  const { user } = useContext(UserContext);
  const evs = useProg("/admin/events");
  const [org, setOrg] = useState("");
  const [ev, setEv] = useState("");
  const q = `/admin/report?${new URLSearchParams({ ...(org && { organizer: org }), ...(ev && { event: ev }) })}`;
  const rep = useProg(q);
  const pay = useProg("/payments?status=Pending");
  const [reasons, setReasons] = useState({});
  const [rf, setRf] = useState({ entryId: "", amount: "", txId: "" });
  const [lookup, setLookup] = useState({ entryId: "", ref: "" });
  const [stm, setStm] = useState(null);
  const refund = useProg(null);
  const owners = [...new Map((evs.data?.events || []).map((e) => [e.ownerId, e.owner])).entries()];
  const events = (evs.data?.events || []).filter((e) => !org || e.ownerId === org);
  const find = async () => {
    const r = await refund.run("get", `/admin/statement?${lookup.entryId ? `entryId=${lookup.entryId}` : `ref=${encodeURIComponent(lookup.ref)}`}`);
    setStm(r);
  };
  const r = rep.data;
  return (
    <DashboardLayout role="admin" user={user} title="Finance" subtitle="Reports, payment decisions, refund installments and statements.">
      <Msg msg={rep.msg || pay.msg || refund.msg} />
      <div className="d-flex gap-2 flex-wrap mb-3">
        <select className="form-select w-auto" aria-label="Organizer" value={org} onChange={(e) => { setOrg(e.target.value); setEv(""); }}>
          <option value="">All organizers</option>{owners.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
        </select>
        <select className="form-select w-auto" aria-label="Event" value={ev} onChange={(e) => setEv(e.target.value)}>
          <option value="">All events</option>{events.map((e) => <option key={e._id} value={e._id}>{e.code}</option>)}
        </select>
      </div>
      {r && (
        <div className="settings-card mb-3">
          <p><strong>Entries</strong> Confirmed {r.counts.Confirmed} · Waiting {r.counts.Waiting} · Withdrawn {r.counts.Withdrawn} · Expired {r.counts.Expired}</p>
          <p><strong>Verified receipts</strong> {money(r.receipts)} · <strong>Refunds paid</strong> {money(r.refundsPaid)} · <strong>Refunds outstanding</strong> {money(r.refundsOutstanding)} · <strong>Net cash retained</strong> {money(r.netCash)}</p>
        </div>
      )}
      <h2>Pending payments</h2>
      {pay.data && !pay.data.payments.length && <p>No pending payments.</p>}
      <div className="table-responsive"><table className="table data-table"><tbody>
        {pay.data?.payments.map((p) => (
          <tr key={p.id}>
            <td>{p.eventCode}</td><td>{p.payer}</td><td>{p.ref}</td><td>{money(p.amount)}</td><td>{formatDate(p.at)}</td>
            <td className="d-flex gap-1">
              <button className="btn btn-primary btn-sm" onClick={() => pay.run("post", `/payments/${p.id}/verify`, {})}>Verify</button>
              <input className="form-control form-control-sm" aria-label="Reason" placeholder="Reason" value={reasons[p.id] || ""} onChange={(e) => setReasons({ ...reasons, [p.id]: e.target.value })} />
              <button className="btn btn-outline-soft btn-sm" onClick={() => pay.run("post", `/payments/${p.id}/reject`, { reason: reasons[p.id] || "" })}>Reject</button>
            </td>
          </tr>
        ))}
      </tbody></table></div>
      <h2>Refund installment</h2>
      <div className="d-flex gap-2 flex-wrap mb-3">
        <input className="form-control w-auto" aria-label="Entry ID" placeholder="Entry ID" value={rf.entryId} onChange={(e) => setRf({ ...rf, entryId: e.target.value })} />
        <input className="form-control w-auto" aria-label="Amount" type="number" placeholder="Amount" value={rf.amount} onChange={(e) => setRf({ ...rf, amount: e.target.value })} />
        <input className="form-control w-auto" aria-label="Transaction ID" placeholder="Transaction ID" value={rf.txId} onChange={(e) => setRf({ ...rf, txId: e.target.value })} />
        <button className="btn btn-primary" onClick={async () => { if (await refund.run("post", "/refunds", { ...rf, amount: Number(rf.amount) })) { setRf({ entryId: "", amount: "", txId: "" }); rep.load(); } }}>Record Installment</button>
      </div>
      <h2>Statement lookup</h2>
      <div className="d-flex gap-2 flex-wrap mb-3">
        <input className="form-control w-auto" aria-label="Entry ID" placeholder="Entry ID" value={lookup.entryId} onChange={(e) => setLookup({ ref: "", entryId: e.target.value })} />
        <input className="form-control w-auto" aria-label="Payment reference" placeholder="Payment reference" value={lookup.ref} onChange={(e) => setLookup({ entryId: "", ref: e.target.value })} />
        <button className="btn btn-outline-soft" onClick={find}>Find</button>
      </div>
      {stm && (
        <div className="settings-card">
          <h3>{stm.statement.eventCode} · {stm.captain} · {stm.statement.status}</h3>
          <p>Roster: {stm.roster.join(", ")}</p>
          <p>Fee {money(stm.statement.fee)} · Discount {money(stm.statement.discount)} · Charge {money(stm.statement.charge)} · Verified {money(stm.statement.verified)} · Balance {money(stm.statement.balance)}</p>
          <p>Entitlement {money(stm.statement.entitlement)} · Refunded {money(stm.statement.refunded)} · Still due {money(stm.statement.refundDue)}</p>
          <ul>{stm.statement.payments.map((p) => <li key={p.id}>{p.ref} · {money(p.amount)} · {p.status}{p.note ? ` · ${p.note}` : ""}</li>)}</ul>
          <ul>{stm.statement.installments.map((i) => <li key={i.tx}>{i.tx} · {money(i.amount)}</li>)}</ul>
        </div>
      )}
    </DashboardLayout>
  );
}
