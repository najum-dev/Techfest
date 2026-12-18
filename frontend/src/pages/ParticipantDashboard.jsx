import React, { useContext, useEffect, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import EventCard from "../components/EventCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { handleGetFestivalFunction } from "../api.js";
export default function ParticipantDashboard() {
  const { user } = useContext(UserContext);
  const [events, setEvents] = useState([]);
  useEffect(() => {
    handleGetFestivalFunction().then((r) => setEvents(r.data.events
      .filter((e) => e.state === "Open")
      .sort((a, b) => new Date(a.closingAt) - new Date(b.closingAt) || (a.code < b.code ? -1 : 1)))).catch(() => {});
  }, []);
  return (
    <DashboardLayout role="participant" user={user} title="Participant Dashboard" subtitle={`${user.name}, ${user.university}, Division ${user.division}, ${user.email}`}>
      <h2>Open events</h2>
      {!events.length && <p>No events are open now.</p>}
      <div className="event-grid">{events.map((e) => <EventCard key={e._id} event={e} />)}</div>
    </DashboardLayout>
  );
}
