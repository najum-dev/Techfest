import React, { useContext } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { formatDate } from "../components/EventCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { useReg, Msg } from "../reg.jsx";
export default function Notices() {
  const { user } = useContext(UserContext);
  const { data, msg, run } = useReg("/notices");
  return (
    <DashboardLayout role="participant" user={user} title="Notices" subtitle={data ? `${data.unread} unread` : ""}>
      <Msg msg={msg} />
      {data?.unread > 0 && <button className="btn btn-outline-soft mb-3" onClick={() => run("post", "/notices/read-all", {})}>Mark all as read</button>}
      {data && !data.notices.length && <p>No notices yet.</p>}
      {data?.notices.map((n) => (
        <div key={n._id} className="settings-card mb-2" style={{ borderLeft: n.read ? "0" : "4px solid #ffc247" }}>
          <strong>{n.action}</strong> · {n.eventCode}{n.teamName ? ` · ${n.teamName}` : ""}
          {n.actor ? ` · ${n.actor}` : ""}{n.reason ? ` · Reason: ${n.reason}` : ""}
          <div><small>{formatDate(n.createdAt)}{n.entryId ? ` · Entry ${n.entryId}` : ""}</small></div>
          {!n.read && <button className="btn btn-link btn-sm p-0" onClick={() => run("post", `/notices/${n._id}/read`, {})}>Mark as read</button>}
        </div>
      ))}
    </DashboardLayout>
  );
}
