import React, { useContext } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { UserContext } from "../context/UserContext.jsx";
import { useFestival } from "../hooks.js";
import { formatDate } from "./EventCard.jsx";
const home = { participant: "/participant", organizer: "/organizer", admin: "/admin", judge: "/profile", financial: "/financial-reports" };
export const Logo = () => (
  <>
    <span className="brand-mark"><i className="bi bi-cpu-fill"></i></span>
    <span>TECH<span className="brand-accent">FEST</span><small>UNIVERSITY TECHNOLOGY FESTIVAL</small></span>
  </>
);
export function ClockChip() {
  const festival = useFestival();
  return festival ? <span className="clock-chip"><i className="bi bi-clock-history"></i>Festival clock <b>{formatDate(festival.clock)}</b> PKT</span> : null;
}
export default function Navbar() {
  const { user, logout } = useContext(UserContext);
  const navigate = useNavigate();
  return (
    <header className="topbar">
      <Link to="/" className="brand"><Logo /></Link>
      <nav>
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/events">Events</NavLink>
        {user && user.role === "admin" && (
  <>
    <NavLink to="/financial-reports">Financial</NavLink>
    <NavLink to="/appeals">Appeals</NavLink>
  </>
)}
        {user && <NavLink to={home[user.role]}>{user.role === "judge" ? "My Profile" : "Dashboard"}</NavLink>}
      </nav>
      <div className="topbar-actions">
        <ClockChip />
        {user ? (
          <button className="btn btn-outline-soft btn-sm" onClick={() => { logout(); navigate("/"); }}>
            <i className="bi bi-box-arrow-right"></i> Sign Out
          </button>
        ) : (
          <>
            <Link className="nav-signin" to="/login"><i className="bi bi-box-arrow-in-right"></i> Sign In</Link>
            <Link className="btn btn-primary btn-sm" to="/register"><i className="bi bi-person-plus"></i> Register</Link>
          </>
        )}
      </div>
    </header>
  );
}
