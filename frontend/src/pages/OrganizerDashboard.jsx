import React, { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import DashboardLayout from "../components/DashboardLayout.jsx";
import StatCard from "../components/StatCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { handleGetEventsFunction, handleGetMyEventsFunction } from "../api.js";
export default function OrganizerDashboard() {
  const { user } = useContext(UserContext);
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    handleGetMyEventsFunction()
      .then((res) => {
        if (active) {
          let list = res.data.events || [];
          setEvents(list);
        }
      })
      .catch((err) => {
        if (active)
          setError(
            err.response?.data?.message || "Unable to load organizer events.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  const counts = ["Draft", "Upcoming", "Open", "Closed"].map((state) => ({
    state,
    count: events.filter((e) => e.state === state).length,
  }));
  return (
    <DashboardLayout
      role="organizer"
      user={user}
      title="Organizer Dashboard"
      subtitle="Monitor your events and manage the festival program."
    >
      <div className="dashboard-actions">
        <Link to="/organizer/events" className="btn btn-primary">
          <i className="bi bi-plus-lg"></i> Manage my events
        </Link>
      </div>
      <div className="stat-grid four">
        <StatCard
          label="Total events"
          value={events.length}
          icon="bi-calendar2-week"
        />
        <StatCard
          label="Drafts"
          value={events.filter((e) => e.state === "Draft").length}
          icon="bi-file-earmark"
        />
        <StatCard
          label="Published"
          value={events.filter((e) => e.published).length}
          icon="bi-broadcast"
        />
        <StatCard
          label="Open now"
          value={events.filter((e) => e.state === "Open").length}
          icon="bi-unlock"
        />
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      <section className="chart-panel">
        <div className="panel-heading">
          <div>
            <h2>Events by state</h2>
            <p>Counts for your events, including drafts.</p>
          </div>
        </div>
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={counts}
              margin={{ top: 10, right: 20, left: -20, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e9eeeb"
              />
              <XAxis dataKey="state" axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar
                dataKey="count"
                fill="#236b66"
                radius={[7, 7, 0, 0]}
                barSize={42}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </DashboardLayout>
  );
}
