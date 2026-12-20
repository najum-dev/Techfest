import React, { useContext, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { formatDate } from "../components/EventCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { useReg, Msg } from "../reg.jsx";
function TeamCard({ team, run, userId }) {
  const [email, setEmail] = useState("");
  return (
    <div className="settings-card mb-3">
      <h3>{team.eventCode} · {team.name}</h3>
      <p><strong>Captain:</strong> {team.captain.name} · <strong>Registration status:</strong> {team.entryStatus}{team.locked ? " (roster locked)" : ""}</p>
      <h4>Accepted roster</h4>
      <ul>
        {team.members.map((m) => (
          <li key={m._id}>{m.name}
            {team.isCaptain && m._id !== userId && <button className="btn btn-link btn-sm" onClick={() => run("post", `/teams/${team._id}/transfer`, { userId: m._id })}>Transfer Leadership</button>}
          </li>
        ))}
      </ul>
      <h4>Outstanding invitations</h4>
      {!team.outstanding.length && <p>None.</p>}
      <ul>
        {team.outstanding.map((i) => (
          <li key={i._id}>{i.recipient.name} ({i.recipient.email})
            {team.isCaptain && <button className="btn btn-link btn-sm" onClick={() => run("post", `/invitations/${i._id}/revoke`, {})}>Revoke</button>}
          </li>
        ))}
      </ul>
      {team.isCaptain ? (
        <>
          <div className="d-flex gap-2 mb-2">
            <input className="form-control" aria-label="Invitee email" placeholder="Participant email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className="btn btn-primary" onClick={async () => { if (await run("post", `/teams/${team._id}/invitations`, { email })) setEmail(""); }}>Invite</button>
          </div>
          <button className="btn btn-primary me-2" onClick={() => run("post", `/teams/${team._id}/enter`, {})}>Enter Team</button>
          {team.entryId && <button className="btn btn-outline-soft" onClick={() => run("post", `/entries/${team.entryId}/withdraw`, {})}>Withdraw</button>}
        </>
      ) : (
        <button className="btn btn-outline-soft" onClick={() => run("post", `/teams/${team._id}/leave`, {})}>Leave Team</button>
      )}
    </div>
  );
}
const InviteTable = ({ rows, who, children }) => (
  <div className="table-responsive">
    <table className="table data-table">
      <thead><tr><th>Competition</th><th>Team</th><th>{who === "from" ? "From" : "To"}</th><th>Time</th><th>Outcome</th><th></th></tr></thead>
      <tbody>
        {rows.map((i) => (
          <tr key={i._id}>
            <td>{i.eventCode}</td><td>{i.teamName}</td><td>{(who === "from" ? i.sender : i.recipient).name}</td>
            <td>{formatDate(i.resolvedAt || i.createdAt)}</td><td>{i.status}</td><td>{i.status === "Pending" && children(i)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
export default function Teams() {
  const { user } = useContext(UserContext);
  const { data, msg, run } = useReg("/me");
  const [form, setForm] = useState({ eventId: "", name: "" });
  const upcoming = (data?.events || []).filter((e) => e.format === "Competition" && e.state === "Upcoming").sort((a, b) => +new Date(a.openingAt) - +new Date(b.openingAt))[0];
  const open = (data?.events || []).filter((e) => e.format === "Competition" && e.state === "Open" && !e.teamId);
  return (
    <DashboardLayout role="participant" user={user} title="Teams" subtitle="Form teams, invite members and enter competitions.">
      <Msg msg={msg} />
      {data && (
        <>
          <div className="settings-card mb-3">
            <h3>Form a team</h3>
            <div className="d-flex flex-wrap gap-2">
              <select className="form-select w-auto" aria-label="Competition" value={form.eventId} onChange={(e) => setForm({ ...form, eventId: e.target.value })}>
                <option value="">Select competition</option>
                {open.map((e) => <option key={e._id} value={e._id}>{e.code} · {e.title}</option>)}
              </select>
              <input className="form-control w-auto" aria-label="Team name" placeholder="Team name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <button className="btn btn-primary" disabled={!form.eventId || !form.name.trim()} onClick={async () => { if (await run("post", "/teams", form)) setForm({ eventId: "", name: "" }); }}>Form Team</button>
            </div>
            {!open.length && (
              <p className="mt-2 mb-0"><small>
                No competition is open for registration at the festival clock ({formatDate(data.clock)}).
                {upcoming ? ` Next: ${upcoming.code} opens ${formatDate(upcoming.openingAt)}.` : ""} Ask the administrator to advance the festival clock, or re-run the seed.
              </small></p>
            )}
          </div>
          <h2>My teams</h2>
          {!data.teams.length && <p>You are not on a team.</p>}
          {data.teams.map((t) => <TeamCard key={t._id} team={t} run={run} userId={user._id || user.id} />)}
          <h2>Invitations received</h2>
          <InviteTable rows={data.received} who="from">
            {(i) => (<><button className="btn btn-primary btn-sm me-1" onClick={() => run("post", `/invitations/${i._id}/accept`, {})}>Accept</button>
              <button className="btn btn-outline-soft btn-sm" onClick={() => run("post", `/invitations/${i._id}/decline`, {})}>Decline</button></>)}
          </InviteTable>
          <h2>Invitations sent</h2>
          <InviteTable rows={data.sent} who="to">{() => null}</InviteTable>
        </>
      )}
    </DashboardLayout>
  );
}
