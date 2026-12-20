import React, { useContext, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import DashboardLayout from "../components/DashboardLayout.jsx";
import StatCard from "../components/StatCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import {
  handleGetAdminStatsFunction,
  handleGetFestivalFunction,
  handleUpdateFestivalFunction,
} from "../api.js";
const COLORS = ["#236b66", "#79aaa4", "#d6a35d", "#9aa5a1"];
export default function AdminDashboard() {
  const { user } = useContext(UserContext);
  const [stats, setStats] = useState(null);
  const [festival, setFestival] = useState(null);
  const [entries] = useState([]);
  const [events] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm();
  useEffect(() => {
    let active = true;
    Promise.all([handleGetAdminStatsFunction(), handleGetFestivalFunction()])
      .then(([a, b]) => {
        if (active) {
          setStats(a.data);
          setFestival(b.data.festival);
          reset({
            title: b.data.festival.title,
            firstDate: b.data.festival.firstDate,
            clock: new Date(b.data.festival.clock)
              .toLocaleString("sv-SE", { timeZone: "Asia/Karachi" })
              .replace(" ", "T")
              .slice(0, 16),
          });
        }
      })
      .catch((err) => {
        if (active)
          setError(
            err.response?.data?.message || "Unable to load admin statistics.",
          );
      });
    return () => {
      active = false;
    };
  }, [reset]);
  async function save(data) {
    setError("");
    setMessage("");
    try {
      const res = await handleUpdateFestivalFunction({
        ...data,
        clock: new Date(data.clock + ":00+05:00").toISOString(),
      });
      setFestival(res.data.festival);
      window.dispatchEvent(new Event("clock"));
      setMessage("Festival settings and clock updated.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update festival.");
    }
  }
  const stateData = stats
    ? Object.entries(stats.events).map(([name, value]) => ({ name, value }))
    : [];
  const roleData = stats
    ? Object.entries(stats.users).map(([name, value]) => ({ name, value }))
    : [];
  const formatData = stats
    ? Object.entries(stats.formatCounts).map(([name, value]) => ({
        name,
        value,
      }))
    : [];
  return (
    <DashboardLayout
      role="admin"
      user={user}
      title="Admin Dashboard"
      subtitle="A live view of festival activity, users and configuration."
    >
      <div className="stat-grid four">
        <StatCard
          label="Total users"
          value={stats?.totalUsers ?? "—"}
          icon="bi-people"
        />
        <StatCard
          label="Total events"
          value={stats?.totalEvents ?? "—"}
          icon="bi-calendar2-week"
        />
        <StatCard
          label="Published events"
          value={
            stats
              ? stats.events.Upcoming + stats.events.Open + stats.events.Closed
              : "—"
          }
          icon="bi-broadcast"
        />
        <StatCard
          label="Draft events"
          value={stats?.events.Draft ?? "—"}
          icon="bi-file-earmark"
        />
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      <div className="charts-grid">
        <section className="chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Events by state</h2>
              <p>All festival event records.</p>
            </div>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stateData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e9eeeb"
                />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip />
                <Bar dataKey="value" fill="#236b66" radius={[7, 7, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Users by role</h2>
              <p>Registered accounts by access level.</p>
            </div>
          </div>
          <div className="chart-wrap pie-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={roleData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {roleData.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-legend">
            {roleData.map((item, index) => (
              <span key={item.name}>
                <i style={{ background: COLORS[index % COLORS.length] }}></i>
                {item.name} <strong>{item.value}</strong>
              </span>
            ))}
          </div>
        </section>
      </div>
      <div className="admin-lower-grid">
        <section className="chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Event formats</h2>
              <p>Workshop and competition distribution.</p>
            </div>
          </div>
          <div className="chart-wrap short-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={formatData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e9eeeb"
                />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip />
                <Bar
                  dataKey="value"
                  fill="#d6a35d"
                  radius={[7, 7, 0, 0]}
                  barSize={55}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="settings-card" id="payments">
          <div className="panel-heading">
            <div>
              <h2>Payment Management</h2>
              <p>Verify or reject pending payments with reason.</p>
            </div>
          </div>
          {festival && entries && (
            <div className="payment-table">
              <h3>Pending Payments</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Entry</th>
                    <th>Event</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e) => (
                    <tr key={e._id}>
                      <td>{e._id.toString().slice(0, 8)}...</td>
                      <td>{e.eventCode}</td>
                      <td>{e.invoice ? e.invoice.amount || e.paymentAmount : e.paymentAmount}</td>
                      <td>{e.paymentStatus}</td>
                      <td>
                        {e.paymentStatus === "Pending" && (
                          <>
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => verifyPayment(e._id)}
                            >
                              Verify
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => rejectPayment(e._id, "")}
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {festival && (
            <div className="payment-table">
              <h3>Cancel Event</h3>
              <p>Cancellation releases venue, judges and active entries.</p>
              <select disabled={isSubmitting}>
                <option value="">Select event to cancel</option>
                {events.map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.code} - {e.title}
                  </option>
                ))}
              </select>
              <button className="btn btn-danger" disabled={isSubmitting}>
                Cancel Event
              </button>
            </div>
          )}
        </section>
        <section className="settings-card" id="settings">
          <div className="panel-heading">
            <div>
              <h2>Festival settings</h2>
              <p>Control the official festival clock.</p>
            </div>
            <span className="role-chip">Administrator</span>
          </div>
          {festival && (
            <form className="festival-form" onSubmit={handleSubmit(save)}>
              <label>Festival title</label>
              <input {...register("title", { required: true })} />
              <label>First festival date</label>
              <input
                type="date"
                disabled={festival.datesLocked}
                {...register("firstDate", { required: true })}
              />
              <small>
                Festival duration is three consecutive calendar days. Dates lock
                after first publication.
              </small>
              <label>Festival clock (Pakistan time)</label>
              <input
                type="datetime-local"
                {...register("clock", { required: true })}
              />
              <small>
                The clock only moves forward. It does not follow the visitor's
                computer clock.
              </small>
              <button className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Advance Clock"}
              </button>
            </form>
          )}
          {message && <div className="alert alert-success mt-3">{message}</div>}
        </section>
      </div>
    </DashboardLayout>
  );
}
export async function verifyPayment(entryId) {
  return API.post(`/admin/payments/${entryId}/verify`);
}
export async function rejectPayment(entryId, reason) {
  return API.post(`/admin/payments/${entryId}/reject`, { reason });
}
export async function cancelEvent(eventId) {
  return API.post(`/events/${eventId}/cancel`);
}
export async function processRefundInstallment(eventId, amount, transactionId) {
  return API.post(`/events/${eventId}/refund/installment`, { amount, transactionId });
}