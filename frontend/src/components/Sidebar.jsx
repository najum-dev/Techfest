import React from "react";
import { NavLink, Link } from "react-router-dom";
export default function Sidebar({ role = "participant", user }) {
  const admin = [
    ["Overview", "/admin", "bi-grid"],
    ["Users", "/admin/users", "bi-people"],
    ["Festival settings", "/admin#settings", "bi-calendar3"],
  ];
  const organizer = [
    ["Overview", "/organizer", "bi-grid"],
    ["Manage events", "/organizer/events", "bi-calendar-event"],
  ];
  const participant = [
    ["Overview", "/participant", "bi-grid"],
    ["My profile", "/profile", "bi-person"],
  ];
  const links =
    role === "admin" ? admin : role === "organizer" ? organizer : participant;
  return (
    <aside className="sidebar">
      <Link to="/" className="brand side-brand">
        <span className="brand-mark">
          <i className="bi bi-cpu-fill"></i>
        </span>
        <span>
          TECH<span className="brand-accent">FEST</span>
          <small>FESTIVAL PORTAL</small>
        </span>
      </Link>
      <div className="side-label">WORKSPACE</div>
      {links.map(([label, path, icon]) => (
        <NavLink
          key={path}
          end
          to={path.split("#")[0]}
          className={({ isActive }) => `side-link ${isActive ? "active" : ""}`}
        >
          <i className={`bi ${icon}`}></i>
          {label}
        </NavLink>
      ))}
      <div className="side-bottom">
        <div className="side-profile">
          <div className="avatar">{user?.name?.slice(0, 1) || "U"}</div>
          <div>
            <strong>{user?.name}</strong>
            <small>{role}</small>
          </div>
        </div>
        <Link className="side-link" to="/">
          <i className="bi bi-box-arrow-left"></i>Back to festival
        </Link>
      </div>
    </aside>
  );
}
