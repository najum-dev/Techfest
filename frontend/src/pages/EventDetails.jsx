import React, { useCallback, useContext, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { handleGetEventFunction, registrationApi } from "../api.js";
import { formatDate } from "../components/EventCard.jsx";
export default function EventDetails() {
  const { id } = useParams();
  const { user } = useContext(UserContext);
  const [event, setEvent] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const res = await handleGetEventFunction(id);
      setEvent(res.data.event);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Event not found.");
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);
  async function requestPlace() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await registrationApi("post", "/entries", { eventId: id });
      setMessage({ type: "success", text: res.data.message });
      await load();
    } catch (err) {
      setMessage({
        type: "danger",
        text: err.response?.data?.message || "Unable to request a place.",
      });
      await load();
    } finally {
      setBusy(false);
    }
  }
  const participant = user?.role === "participant";
  const active = ["Confirmed", "Waiting"].includes(event?.myStatus);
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
                  <span>Vacancies</span>
                  <strong>{event.vacancies ?? 0} places</strong>
                </div>
                <div>
                  <span>Queue size</span>
                  <strong>{event.queueSize ?? 0} waiting</strong>
                </div>
                {participant && event.myStatus && (
                  <div>
                    <span>My status</span>
                    <strong>{event.myStatus}</strong>
                  </div>
                )}
                <div>
                  <span>Organizer</span>
                  <strong>{event.owner?.name || "Festival team"}</strong>
                </div>
              </div>
              <h3>About this event</h3>
              <p className="body-copy">{event.description}</p>
            </section>
            <aside className="detail-aside">
              <div className="aside-label">SESSION</div>
              <div className="body-copy">
                {event.state === "Cancelled" ? `Cancelled: ${event.cancellationReason}` : event.scheduled ? `${event.venueName} · ${event.day} ${event.startTime}-${event.endTime}` : "Unscheduled"}
              </div>
              <div className="aside-label">REMAINING PLACES</div>
              <div className="body-copy">{event.state === "Cancelled" ? 0 : event.vacancies ?? "-"}</div>
              <div className="detail-divider"></div>
              <div className="aside-label">ENTRY FEE</div>
              <div className="detail-price">
                {event.fee === 0
                  ? "Free"
                  : `PKR ${Number(event.fee).toLocaleString()}`}
              </div>
              <div className="detail-divider"></div>
              {message && (
                <div className={`alert alert-${message.type}`} role="alert">
                  {message.text}
                </div>
              )}
              <p>
                <i className="bi bi-info-circle"></i>{" "}
                {event.vacancies ?? 0} of {event.capacity} places vacant ·{" "}
                {event.queueSize ?? 0} on the waiting list.
              </p>
              {participant ? (
                event.format !== "Workshop" ? (
                  <p>
                    Competitions are entered as teams.{" "}
                    <Link to="/participant/teams" className="text-link">
                      Go to Teams
                    </Link>
                  </p>
                ) : event.state !== "Open" ? (
                  <p>
                    <i className="bi bi-info-circle"></i>{" "}
                    {event.state === "Upcoming"
                      ? "Registration has not opened yet."
                      : "Registration has closed."}
                  </p>
                ) : active ? (
                  <>
                    <p>
                      <i className="bi bi-check2-circle"></i> Your entry status
                      is {event.myStatus.toLowerCase()}.
                    </p>
                    <Link
                      to="/participant/registrations"
                      className="btn btn-primary w-100"
                    >
                      Manage registration
                    </Link>
                  </>
                ) : (
                  <button
                    className="btn btn-primary w-100"
                    disabled={busy}
                    onClick={requestPlace}
                  >
                    {busy
                      ? "Submitting..."
                      : event.vacancies > 0
                        ? "Request Place"
                        : "Join Waiting List"}
                  </button>
                )
              ) : user ? (
                <p>
                  <i className="bi bi-info-circle"></i> Only participants can
                  request a place or join a waiting list.
                </p>
              ) : (
                <>
                  <p>
                    <i className="bi bi-info-circle"></i> Sign in as a
                    participant to request a place or join a waiting list.
                  </p>
                  <Link to="/login" className="btn btn-primary w-100">
                    Sign In
                  </Link>
                </>
              )}
              <Link
                to="/events"
                className="btn btn-outline-soft w-100 mt-2"
              >
                Explore other events
              </Link>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}
