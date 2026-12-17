import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import { handleGetEventFunction } from "../api.js";
import { formatDate } from "../components/EventCard.jsx";
export default function EventDetails() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    handleGetEventFunction(id)
      .then((res) => {
        if (active) setEvent(res.data.event);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Event not found.");
      });
    return () => {
      active = false;
    };
  }, [id]);
  return (
    <>
      <Navbar />
      <main className="detail-page">
        <Link to="/events" className="back-link">
          <i className="bi bi-arrow-left"></i> Back to events
        </Link>
        <h1>Event Details</h1>
        {error ? (
          <div className="alert alert-warning mt-4">{error}</div>
        ) : !event ? (
          <div className="empty-state">Loading event details...</div>
        ) : (
          <div className="detail-layout">
            <section className="detail-main">
              <div className="detail-kicker">
                <span className={`state-pill ${event.state.toLowerCase()}`}>
                  {event.state}
                </span>
                <span>{event.format}</span>
                <span>{event.code}</span>
              </div>
              <h2>{event.title}</h2>
              <p className="detail-description">{event.description}</p>
              <div className="detail-facts">
                <div>
                  <span>Opening</span>
                  <strong>{formatDate(event.openingAt)}</strong>
                </div>
                <div>
                  <span>Closing</span>
                  <strong>{formatDate(event.closingAt)}</strong>
                </div>
                <div>
                  <span>Entry capacity</span>
                  <strong>{event.capacity} entries</strong>
                </div>
                <div>
                  <span>Organizer</span>
                  <strong>{event.owner?.name || "Festival team"}</strong>
                </div>
              </div>
              <h3>About this event</h3>
              <p className="body-copy">{event.description}</p>
            </section>
            <aside className="detail-aside">
              <div className="aside-label">ENTRY FEE</div>
              <div className="detail-price">
                {event.fee === 0
                  ? "Free"
                  : `PKR ${Number(event.fee).toLocaleString()}`}
              </div>
              <div className="detail-divider"></div>
              <p>
                <i className="bi bi-info-circle"></i> This page provides event
                information. Registration and payment processing are not part of
                this festival portal.
              </p>
              <Link to="/events" className="btn btn-primary w-100">
                Explore other events
              </Link>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}
