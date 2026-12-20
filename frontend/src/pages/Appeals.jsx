import React, { useContext, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { formatDate } from "../components/EventCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { useProg, Msg } from "../prog.jsx";
function Card({ a, run }) {
  const [f, setF] = useState({ accept: true, newScore: "", reason: "" });
  const stale = a.basedOnVersion !== a.currentVersion;
  return (
    <div className="settings-card mb-3">
      <h3>{a.eventCode} · {a.team} · {a.criterion}</h3>
      <p>Captain {a.captain} · filed {formatDate(a.at)} · status {a.status} · current rank {a.rank} · current {a.criterion} average {a.currentAverage?.toFixed(2)}</p>
      <p>Grounds: {a.grounds}</p>
      {a.ruling && <p>Ruling by {a.ruling.by}: {a.ruling.reason}{a.ruling.newScore != null ? ` · certified score ${a.ruling.newScore}` : ""}</p>}
      {a.status === "Pending" && (
        <>
          {stale && <div className="alert alert-warning">Filed against version {a.basedOnVersion}; the current ranking is version {a.currentVersion}. Ruling reviews the current version.</div>}
          <div className="d-flex gap-2 flex-wrap">
            <select className="form-select w-auto" aria-label="Decision" value={f.accept ? "accept" : "reject"} onChange={(e) => setF({ ...f, accept: e.target.value === "accept" })}>
              <option value="accept">Accept</option><option value="reject">Reject</option>
            </select>
            {f.accept && <input className="form-control w-auto" aria-label="Certified score" type="number" placeholder="Certified score 0-100" value={f.newScore} onChange={(e) => setF({ ...f, newScore: e.target.value })} />}
            <input className="form-control w-auto" aria-label="Reasons" placeholder="Reasons" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
            <button className="btn btn-primary" onClick={() => run("post", `/appeals/${a.id}/rule`, { accept: f.accept, newScore: Number(f.newScore), reason: f.reason, reviewedVersion: a.currentVersion })}>Rule</button>
          </div>
        </>
      )}
    </div>
  );
}
export default function Appeals() {
  const { user } = useContext(UserContext);
  const { data, msg, run } = useProg("/appeals");
  return (
    <DashboardLayout role="admin" user={user} title="Appeals" subtitle="Rule once per appeal, with reasons.">
      <Msg msg={msg} />
      {data && !data.appeals.length && <p>No appeals filed.</p>}
      {data?.appeals.map((a) => <Card key={a.id + a.status} a={a} run={run} />)}
    </DashboardLayout>
  );
}
