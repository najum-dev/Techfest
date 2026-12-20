import React, { useContext, useState } from "react";
import { UserContext } from "../context/UserContext.jsx";
import { useProg, Msg, PublicPage } from "../prog.jsx";
import { formatDate } from "../components/EventCard.jsx";
export default function Results() {
  const { user } = useContext(UserContext);
  const list = useProg("/results");
  const [id, setId] = useState("");
  const [ver, setVer] = useState("");
  const res = useProg(id ? `/results/${id}${ver ? `?version=${ver}` : ""}` : null);
  const [form, setForm] = useState({ criterion: "impact", grounds: "" });
  const d = res.data;
  return (
    <PublicPage title="Results" intro="Select a competition and publication version.">
      <Msg msg={list.msg} /><Msg msg={res.msg} />
      <div className="catalog-toolbar">
        <select className="form-select" aria-label="Competition" value={id} onChange={(e) => { setId(e.target.value); setVer(""); }}>
          <option value="">Select competition</option>
          {list.data?.competitions.map((c) => <option key={c._id} value={c._id}>{c.code} · {c.title}</option>)}
        </select>
        {d && (
          <select className="form-select" aria-label="Version" value={d.version} onChange={(e) => setVer(e.target.value)}>
            {d.versions.map((v) => <option key={v} value={v}>Version {v}</option>)}
          </select>
        )}
      </div>
      {list.data && !list.data.competitions.length && <p>No results have been published yet.</p>}
      {d && (
        <>
          <p>{d.event.code} · version {d.version} · published {formatDate(d.at)} · {d.note}</p>
          {d.mine?.excluded && <div className="alert alert-warning">Your team was excluded from ranking and has no rank. Reason: {d.mine.reason}</div>}
          <div className="table-responsive">
            <table className="table data-table">
              <thead><tr><th>Rank</th><th>Team</th><th>Score</th><th>Design</th><th>Execution</th><th>Impact</th></tr></thead>
              <tbody>
                {d.ranking.map((r) => (
                  <tr key={r.rank}><td>{r.rank}</td><td>{r.teamName}</td><td>{r.total.toFixed(2)}</td><td>{r.design?.toFixed(2) ?? "-"}</td><td>{r.execution?.toFixed(2) ?? "-"}</td><td>{r.impact?.toFixed(2) ?? "-"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {user?.role === "participant" && d.appeal && (
            <div className="settings-card mb-3">
              <h3>Appeal</h3>
              {d.appeal.filed ? <p>Appeal on {d.appeal.filed.criterion}: {d.appeal.filed.status}{d.appeal.filed.ruling ? ` · ${d.appeal.filed.ruling.reason}` : ""}</p>
                : d.appeal.open ? (
                  <div className="d-flex gap-2 flex-wrap">
                    <select className="form-select w-auto" aria-label="Criterion" value={form.criterion} onChange={(e) => setForm({ ...form, criterion: e.target.value })}>
                      {["design", "execution", "impact"].map((c) => <option key={c}>{c}</option>)}
                    </select>
                    <input className="form-control w-auto" aria-label="Grounds" placeholder="Written grounds" value={form.grounds} onChange={(e) => setForm({ ...form, grounds: e.target.value })} />
                    <button className="btn btn-primary" onClick={async () => { if (await res.run("post", "/appeals", { eventId: id, ...form })) res.load(); }}>Submit Appeal</button>
                  </div>
                ) : <p>The appeal window has closed.</p>}
            </div>
          )}
        </>
      )}
    </PublicPage>
  );
}
