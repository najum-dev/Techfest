import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useProg, Msg, PublicPage } from "../prog.jsx";
export default function Program() {
  const { data, msg } = useProg("/schedule");
  const [day, setDay] = useState("");
  const [venue, setVenue] = useState("");
  const rows = (data?.events || []).filter((e) => (day === "" || (day === "unscheduled" ? !e.scheduled && !e.cancelled : e.day === day && e.scheduled)) && (!venue || e.venueCode === venue))
    .sort((a, b) => (a.scheduled === b.scheduled ? 0 : a.scheduled ? -1 : 1) || `${a.day}${a.startTime}`.localeCompare(`${b.day}${b.startTime}`));
  return (
    <PublicPage title="Program" intro="Browse the three-day festival program by day and venue.">
      <Msg msg={msg} />
      {data && (
        <>
          <div className="catalog-toolbar">
            <select className="form-select" aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)}>
              <option value="">All days</option>
              {data.days.map((d, i) => <option key={d} value={d}>Day {i + 1} · {d}</option>)}
              <option value="unscheduled">Unscheduled</option>
            </select>
            <select className="form-select" aria-label="Venue" value={venue} onChange={(e) => setVenue(e.target.value)}>
              <option value="">All venues</option>
              {data.venues.map((v) => <option key={v._id} value={v.code}>{v.code} · {v.name}</option>)}
            </select>
          </div>
          <div className="results-line">{rows.length} events</div>
          {!rows.length && <p>No events match.</p>}
          <div className="table-responsive">
            <table className="table data-table">
              <thead><tr><th>Code</th><th>Title</th><th>Format</th><th>Session</th><th>Remaining places</th><th>State</th></tr></thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e._id}>
                    <td><Link to={`/events/${e._id}`}>{e.code}</Link></td><td>{e.title}</td><td>{e.format}</td>
                    <td>{e.cancelled ? `Cancelled: ${e.cancellation.reason}` : e.scheduled ? `${e.day} ${e.startTime}-${e.endTime} · ${e.venueCode}` : <span className="state-pill draft">Unscheduled</span>}</td>
                    <td>{e.remaining}</td><td><span className={`state-pill ${e.state.toLowerCase()}`}>{e.state}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </PublicPage>
  );
}
