import React, { useContext } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { useProg, Msg } from "../prog.jsx";
const Table = ({ rows, cols }) => (
  <div className="table-responsive"><table className="table data-table">
    <thead><tr>{cols.map((c) => <th key={c[0]}>{c[0]}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={r.entryId}>{cols.map((c) => <td key={c[0]}>{c[1](r)}</td>)}</tr>)}</tbody>
  </table></div>
);
export default function MySchedule() {
  const { user } = useContext(UserContext);
  const { data, msg } = useProg("/my-schedule");
  const base = [["Event", (r) => `${r.code} · ${r.title}`], ["Team", (r) => r.teamName || "-"]];
  return (
    <DashboardLayout role="participant" user={user} title="My Schedule" subtitle="Confirmed sessions in time order, with waiting and unscheduled commitments separate.">
      <Msg msg={msg} />
      {data && (
        <>
          <h2>Confirmed sessions</h2>
          {!data.sessions.length && <p>No scheduled confirmed sessions.</p>}
          {!!data.sessions.length && <Table rows={data.sessions} cols={[...base, ["Day", (r) => r.day], ["Time", (r) => `${r.startTime}-${r.endTime}`], ["Venue", (r) => r.venue]]} />}
          <h2>Unscheduled commitments</h2>
          {!data.unscheduled.length && <p>None.</p>}
          {!!data.unscheduled.length && <Table rows={data.unscheduled} cols={[...base, ["Status", () => "Confirmed · awaiting allocation"]]} />}
          <h2>Waiting entries</h2>
          {!data.waiting.length && <p>None.</p>}
          {!!data.waiting.length && <Table rows={data.waiting} cols={[...base, ["Session", (r) => (r.day ? `${r.day} ${r.startTime}-${r.endTime}` : "Unscheduled")]]} />}
        </>
      )}
    </DashboardLayout>
  );
}
