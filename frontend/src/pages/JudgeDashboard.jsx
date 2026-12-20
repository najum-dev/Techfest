import React, { useContext, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { formatDate } from "../components/EventCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { useProg, Msg } from "../prog.jsx";
function Team({ t, locked, run }) {
  const src = t.draft || t.current || {};
  const [v, setV] = useState({ design: src.design ?? "", execution: src.execution ?? "", impact: src.impact ?? "" });
  return (
    <div className="settings-card mb-2">
      <strong>{t.teamName}</strong> · {t.members.join(", ")} · {t.current ? `submitted v${t.current.version}` : "not submitted"}
      <div className="d-flex gap-2 flex-wrap my-2">
        {["design", "execution", "impact"].map((c) => (
          <input key={c} className="form-control w-auto" style={{ maxWidth: 130 }} aria-label={c} type="number" min="0" max="100" placeholder={c} value={v[c]} onChange={(e) => setV({ ...v, [c]: e.target.value })} disabled={locked} />
        ))}
        {!locked && <>
          <button className="btn btn-outline-soft btn-sm" onClick={() => run("post", "/judge/draft", { entryId: t.entryId, ...v })}>Save Draft</button>
          <button className="btn btn-primary btn-sm" onClick={() => run("post", "/judge/submit", { entryId: t.entryId, ...v })}>{t.current ? "Submit Revision" : "Submit"}</button>
        </>}
      </div>
      {!!t.versions.length && <small>Versions: {t.versions.map((x) => `v${x.version} ${x.design}/${x.execution}/${x.impact} (${formatDate(x.at)})`).join(" · ")}</small>}
    </div>
  );
}
export default function JudgeDashboard() {
  const { user } = useContext(UserContext);
  const { data, msg, run } = useProg("/judge/events");
  return (
    <DashboardLayout role="judge" user={user} title="Judge Dashboard" subtitle="Your assigned competitions and evaluation progress.">
      <Msg msg={msg} />
      {data && !data.events.length && <p>No competitions are assigned to you.</p>}
      {data?.events.map((e) => (
        <div key={e._id} className="mb-4">
          <h2>{e.code} · {e.title}</h2>
          <p>{e.day} {e.startTime}-{e.endTime} · {e.venue} · Progress {e.progress.submitted} of {e.progress.total} teams{e.published ? " · results published" : ""}</p>
          {!e.attendanceFinal && <p>Eligible teams appear after attendance is final.</p>}
          {e.attendanceFinal && !e.teams.length && <p>No eligible teams.</p>}
          {e.teams.map((t) => <Team key={t.entryId + (t.current?.version || 0)} t={t} locked={e.published} run={run} />)}
        </div>
      ))}
    </DashboardLayout>
  );
}
