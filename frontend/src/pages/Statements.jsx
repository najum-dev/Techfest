import React, { useContext, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { formatDate } from "../components/EventCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { useProg, Msg, money } from "../prog.jsx";
function Card({ s, run }) {
  const [ref, setRef] = useState("");
  return (
    <div className="settings-card mb-3">
      <h3>{s.eventCode} · {s.eventTitle}{s.teamName ? ` · ${s.teamName}` : ""}</h3>
      <p><strong>Entry ID</strong> {s.entryId} · <strong>Status</strong> {s.status}{s.settled ? " · Settled" : ""}{s.voided ? " · Balance voided" : ""}</p>
      {s.confirmedAt ? (
        <p><strong>Original fee</strong> {money(s.fee)} · <strong>Discount</strong> {money(s.discount)} · <strong>Charge</strong> {money(s.charge)} · <strong>Verified amount</strong> {money(s.verified)} · <strong>Balance</strong> {money(s.balance)}</p>
      ) : <p>No invoice: the entry has not been confirmed.</p>}
      <p><strong>Refund entitlement</strong> {money(s.entitlement)} · <strong>Refunded</strong> {money(s.refunded)} · <strong>Refund still due</strong> {money(s.refundDue)}</p>
      {!!s.installments.length && <><h4>Installments</h4><ul>{s.installments.map((i) => <li key={i.tx}>{i.tx} · {money(i.amount)} · {formatDate(i.at)}</li>)}</ul></>}
      {!!s.payments.length && <><h4>Payments</h4><ul>{s.payments.map((p) => <li key={p.id}>{p.ref} · {money(p.amount)} · {p.status}{p.reason ? ` · ${p.reason}` : ""}</li>)}</ul></>}
      {s.status === "Confirmed" && !s.settled && !s.voided && !s.pending && s.charge > 0 && (
        <div className="d-flex gap-2">
          <input className="form-control w-auto" aria-label="Payment reference" placeholder="Payment reference" value={ref} onChange={(e) => setRef(e.target.value)} />
          <button className="btn btn-primary btn-sm" onClick={async () => { if (await run("post", `/entries/${s.entryId}/pay`, { reference: ref })) setRef(""); }}>Pay {money(s.balance)}</button>
        </div>
      )}
    </div>
  );
}
export default function Statements() {
  const { user } = useContext(UserContext);
  const { data, msg, run } = useProg("/statements");
  return (
    <DashboardLayout role="participant" user={user} title="Statements" subtitle="Invoices, simulated payments and refunds. No real payment is involved.">
      <Msg msg={msg} />
      {data && !data.statements.length && <p>No entries yet.</p>}
      {data?.statements.map((s) => <Card key={s.entryId} s={s} run={run} />)}
    </DashboardLayout>
  );
}
