import React, { useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserContext } from "../context/UserContext.jsx";
export default function Navbar() {
  const { user, logout } = useContext(UserContext);
  const navigate = useNavigate();
  function signOut() {
    logout();
    navigate("/");
  }
  return (
    <header className="topbar">
      <Link to="/" className="brand">
        <span className="brand-mark">
          <i className="bi bi-cpu-fill"></i>
        </span>
        <span>
          TECH<span className="brand-accent">FEST</span>
          <small>UNIVERSITY FESTIVAL</small>
        </span>
      </Link>
      <nav>
        <Link to="/">Home</Link>
        <Link to="/events">Events</Link>
        {user && user.role === "participant" && (
          <Link to="/participant">Dashboard</Link>
        )}
        {user && user.role === "organizer" && (
          <Link to="/organizer">Dashboard</Link>
        )}
        {user && user.role === "admin" && <Link to="/admin">Admin</Link>}
      </nav>
      <div className="topbar-actions">
        {user ? (
          <>
            <span className="nav-user">{user.name}</span>
            <button className="btn btn-outline-soft btn-sm" onClick={signOut}>
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link className="nav-signin" to="/login">
              Sign in
            </Link>
            <Link className="btn btn-primary btn-sm" to="/register">
              Create account <i className="bi bi-arrow-up-right"></i>
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
