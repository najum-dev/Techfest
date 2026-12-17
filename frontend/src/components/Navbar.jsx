import React, { useContext, useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { UserContext } from "../context/UserContext.jsx";
import { handleGetFestivalFunction } from "../api.js";
import { formatDate } from "./EventCard.jsx";
const links = {
  participant: [["/participant", "Participant Dashboard"], ["/profile", "My Profile"]],
  organizer: [["/organizer", "Organizer Dashboard"], ["/organizer/events", "Manage Events"]],
  admin: [["/admin", "Admin Dashboard"], ["/admin/users", "Users"]],
  judge: [["/profile", "My Profile"]],
};
export default function Navbar() {
  const { user, logout } = useContext(UserContext);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [festival, setFestival] = useState(null);
  useEffect(() => {
    const load = () => handleGetFestivalFunction().then((r) => setFestival(r.data.festival)).catch(() => {});
    load();
    window.addEventListener("clock", load);
    return () => window.removeEventListener("clock", load);
  }, [pathname]);
  const items = [["/", "Home"], ["/events", "Events"], ...(user ? links[user.role] : [["/login", "Sign In"], ["/register", "Register"]])];
  return (
    <header className="nav">
      <div className="nav-row">
        <Link to="/" className="nav-brand">{festival?.title || "Technology Festival"}</Link>
        <nav>{items.map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}
          {user && <button onClick={() => { logout(); navigate("/"); }}>Sign Out</button>}</nav>
      </div>
      {festival && <div className="clock">Festival clock <time>{formatDate(festival.clock)}</time> PKT</div>}
    </header>
  );
}
