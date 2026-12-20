import React, { useContext } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import { UserContext } from "../context/UserContext.jsx";
import { Logo } from "./Navbar.jsx";
const menus = {
  admin: [["Admin Dashboard", "/admin", "bi-speedometer2"], ["Users", "/admin/users", "bi-people"], ["Venues", "/admin/venues", "bi-building"], ["Finance", "/admin/finance", "bi-cash-coin"], ["Appeals", "/admin/appeals", "bi-megaphone"], ["Operations", "/admin/operations", "bi-journal-text"]],
  organizer: [["Organizer Dashboard", "/organizer", "bi-speedometer2"], ["Manage Events", "/organizer/events", "bi-calendar-event"], ["Registrations", "/organizer/registrations", "bi-clipboard-check"], ["Program", "/organizer/program", "bi-calendar3"]],
  participant: [["Participant Dashboard", "/participant", "bi-speedometer2"], ["Registrations", "/participant/registrations", "bi-ticket-detailed"], ["Teams", "/participant/teams", "bi-people"], ["My Schedule", "/participant/schedule", "bi-calendar-week"], ["Statements", "/participant/statements", "bi-receipt"], ["Notices", "/participant/notices", "bi-bell"], ["My Profile", "/profile", "bi-person"]],
  judge: [["Judge Dashboard", "/judge", "bi-clipboard2-check"], ["My Profile", "/profile", "bi-person-badge"]],
};
export default function Sidebar({ role = "participant", user }) {
  const { logout } = useContext(UserContext);
  const navigate = useNavigate();
  const links = [["Home", "/", "bi-house"], ["Events", "/events", "bi-ticket-perforated"], ["Program", "/program", "bi-calendar3"], ["Results", "/results", "bi-trophy"]];
  return (
    <aside className="sidebar">
      <Link to="/" className="brand side-brand"><Logo /></Link>
      <div className="side-label">WORKSPACE</div>
      {(menus[role] || menus.participant).map(([label, path, icon]) => (
        <NavLink key={path} end to={path} className={({ isActive }) => `side-link ${isActive ? "active" : ""}`}>
          <i className={`bi ${icon}`}></i>{label}
        </NavLink>
      ))}
      <div className="side-label side-gap">FESTIVAL</div>
      {links.map(([label, path, icon]) => (
        <NavLink key={path} end to={path} className="side-link"><i className={`bi ${icon}`}></i>{label}</NavLink>
      ))}
      <button className="side-link side-out" onClick={() => { logout(); navigate("/"); }}>
        <i className="bi bi-box-arrow-right"></i>Sign Out
      </button>
      <div className="side-bottom">
        <div className="side-profile">
          <div className="avatar">{user?.name?.slice(0, 1) || "U"}</div>
          <div><strong>{user?.name}</strong><small>{role}</small></div>
        </div>
      </div>
    </aside>
  );
}
