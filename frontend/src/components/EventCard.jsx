import React from "react";
import { Link } from "react-router-dom";
export function formatDate(value) {
  return new Date(value).toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}
export default function EventCard({ event }) {
  return (
    <article className="event-card">
      <div className="event-card-top">
        <span className={`state-pill ${event.state?.toLowerCase()}`}>
          {event.state}
        </span>
        <span className="event-code">{event.code}</span>
      </div>
      <div className="event-symbol">
        <i
          className={`bi ${event.format === "Workshop" ? "bi-easel2" : "bi-trophy"}`}
        ></i>
      </div>
      <span className="event-format">{event.format}</span>
      <h3>{event.title}</h3>
      <p>{event.description}</p>
      <div className="event-meta">
        <span>
          <i className="bi bi-calendar3"></i>
          Closes {formatDate(event.closingAt)}
        </span>
        <span>
          <i className="bi bi-people"></i>
          {event.capacity} entries
        </span>
        {event.vacancies !== undefined && (
          <span>
            <i className="bi bi-ticket-detailed"></i>
            {event.vacancies} vacancies
          </span>
        )}
        {event.queueSize !== undefined && (
          <span>
            <i className="bi bi-hourglass-split"></i>
            Queue {event.queueSize}
          </span>
        )}
        {event.myStatus && (
          <span>
            <i className="bi bi-person-check"></i>
            My status: {event.myStatus}
          </span>
        )}
      </div>
      <div className="event-card-bottom">
        <strong>
          {event.fee === 0
            ? "Free"
            : `PKR ${Number(event.fee).toLocaleString()}`}
        </strong>
        <Link to={`/events/${event._id}`} aria-label={`View ${event.title}`}>
          <i className="bi bi-arrow-up-right"></i>
        </Link>
      </div>
    </article>
  );
}
