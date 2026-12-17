import React, { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout.jsx";
import StatCard from "../components/StatCard.jsx";
import EventCard from "../components/EventCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { handleGetEventsFunction, handleGetFestivalFunction } from "../api.js";
export default function ParticipantDashboard() {
  const { user } = useContext(UserContext);
  const [events, setEvents] = useState([]);
  const [festival, setFestival] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.all([
      handleGetEventsFunction({ page: 1 }),
      handleGetFestivalFunction(),
    ])
      .then(([a, b]) => {
        if (active) {
          setEvents(a.data.events || []);
          setFestival(b.data.festival);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return (
    <DashboardLayout
      role="participant"
      user={user}
      title={`Welcome, ${user?.name?.split(" ")[0] || "participant"}`}
      subtitle="Your festival overview and event discovery space."
    >
      <div className="stat-grid">
        <StatCard
          label="Published events"
          value={festival ? events.length : 0}
          icon="bi-calendar-event"
          note="Available in the catalog"
        />
        <StatCard
          label="Workshops"
          value={events.filter((e) => e.format === "Workshop").length}
          icon="bi-easel"
          note="Hands-on learning"
        />
        <StatCard
          label="Competitions"
          value={events.filter((e) => e.format === "Competition").length}
          icon="bi-trophy"
          note="Test your ideas"
        />
      </div>
      <section className="panel-section">
        <div className="panel-heading">
          <div>
            <h2>Explore published events</h2>
            <p>Discover sessions across the festival program.</p>
          </div>
          <Link className="text-link" to="/events">
            Browse all <i className="bi bi-arrow-up-right"></i>
          </Link>
        </div>
        <div className="event-grid">
          {events.slice(0, 3).map((event) => (
            <EventCard key={event._id} event={event} />
          ))}
        </div>
      </section>
    </DashboardLayout>
  );
}
