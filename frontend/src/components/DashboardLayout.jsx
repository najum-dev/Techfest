import React from "react";
import { ClockChip } from "./Navbar.jsx";
import Sidebar from "./Sidebar.jsx";
export default function DashboardLayout({
  role,
  user,
  title,
  subtitle,
  children,
}) {
  return (
    <div className="dashboard-shell">
      <Sidebar role={role} user={user} />
      <main className="dashboard-main">
        <div className="dashboard-heading">
          <div>
            <div className="eyebrow">{role} workspace</div>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="dashboard-heading-user">
            <ClockChip />
            <span className="avatar">{user?.name?.slice(0, 1)}</span>
            <span>{user?.name}</span>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
