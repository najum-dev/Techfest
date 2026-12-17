import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import { formatDate } from "../components/EventCard.jsx";
import { handleGetFestivalFunction } from "../api.js";
const day = (date, offset) => new Date(+new Date(date + "T12:00:00+05:00") + offset * 864e5)
  .toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });
export default function Home() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    handleGetFestivalFunction().then((r) => setData(r.data)).catch(() => setError("Unable to load the festival. Reload to try again."));
  }, []);
  const f = data?.festival;
  return (
    <>
      <Navbar />
      <section className="hero">
        <h1>{f?.title || "University Technology Festival"}</h1>
        {f && <p>{day(f.firstDate, 0)} to {day(f.firstDate, 2)}</p>}
        {f && <dl>
          <div><dt>Profile ID</dt><dd>{f.profileId}</dd></div>
          <div><dt>Festival time (PKT)</dt><dd>{formatDate(f.clock)}</dd></div>
          <div><dt>Published events</dt><dd>{data.publishedCount}</dd></div>
        </dl>}
        <div className="actions">
          <Link className="btn btn-amber" to="/events">Browse Events</Link>
          <Link className="btn btn-ghost" to="/register">Register</Link>
          <Link className="btn btn-ghost" to="/login">Sign In</Link>
        </div>
      </section>
      <main className="page">
        <h2>Next registration deadlines</h2>
        {error && <div className="alert alert-danger">{error}</div>}
        {data && !data.deadlines.length && <p>No registration deadlines ahead.</p>}
        <ol className="deadlines">
          {data?.deadlines.map((e) => <li key={e._id}>
            <time>{formatDate(e.closingAt)}</time>
            <Link to={`/events/${e._id}`}>{e.title}</Link>
            <span>{e.code}</span>
          </li>)}
        </ol>
      </main>
    </>
  );
}
