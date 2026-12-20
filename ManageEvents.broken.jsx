import React, { useContext, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { UserContext } from "../context/UserContext.jsx";
import {
  handleGetMyEventsFunction,
  handleAddEventFunction,
  handleUpdateEventFunction,
  handlePublishEventFunction,
  handleUnpublishEventFunction,
} from "../api.js";
import { formatDate } from "../components/EventCard.jsx";
const empty = {
  code: "",
  title: "",
  description: "",
  format: "Workshop",
  capacity: 10,
  fee: 0,
  venue: "",
  day: "",
  openingAt: "",
  closingAt: "",
};
export default function ManageEvents() {
  const { user } = useContext(UserContext);
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm({ defaultValues: empty });
  async function load() {
    try {
      const res = await handleGetMyEventsFunction();
      setEvents(res.data.events || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load events.");
    }
  }
  useEffect(() => {
    load();
  }, []);
  function toPKTInput(value) {
    return new Date(value)
      .toLocaleString("sv-SE", { timeZone: "Asia/Karachi" })
      .replace(" ", "T")
      .slice(0, 16);
  }
  function startEdit(event) {
    setEditing(event);
    reset({
      ...event,
      openingAt: toPKTInput(event.openingAt),
      closingAt: toPKTInput(event.closingAt),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function submit(data) {
    setError("");
    setMessage("");
    try {
      const payload = {
        ...data,
        openingAt: new Date(data.openingAt + ":00+05:00").toISOString(),
        closingAt: new Date(data.closingAt + ":00+05:00").toISOString(),
      };
      if (editing) await handleUpdateEventFunction(editing._id, payload);
      else await handleAddEventFunction(payload);
      setMessage(editing ? "Event updated." : "Draft event created.");
      setEditing(null);
      reset(empty);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save event.");
    }
  }
  async function action(id, type) {
    setError("");
    setMessage("");
    try {
      if (type === "publish") await handlePublishEventFunction(id);
      else await handleUnpublishEventFunction(id);
      setMessage(
        type === "publish" ? "Event published." : "Event unpublished.",
      );
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Action failed.");
    }
  }
  return (
    <DashboardLayout
      role="organizer"
      user={user}
      title="Manage Events"
      subtitle="Create drafts and manage publication for events you own."
    >
      <div className="manage-layout">
        <section className="settings-card event-form-card">
          <div className="panel-heading">
            <div>
              <h2>{editing ? "Edit event" : "Create an event"}</h2>
              <p>
                {editing
                  ? "Update your event details."
                  : "New events are saved as drafts."}
              </p>
            </div>
            {editing && (
              <button
                className="btn btn-outline-soft btn-sm"
                onClick={() => {
                  setEditing(null);
                  reset(empty);
                }}
              >
                Cancel
              </button>
            )}
            <form className="form-grid" onSubmit={handleSubmit(submit)}>
              <div>
                <label>Event code</label>
                <input
                  placeholder="e.g. AIW101"
                  disabled={Boolean(editing)}
                  {...register("code", { required: !editing })}
                />
              </div>
              <div>
                <label>Format</label>
                <select {...register("format")}>
                  <option>Workshop</option>
                  <option>Competition</option>
                </select>
              </div>
              <div className="field-full">
                <label>Event title</label>
                <input {...register("title", { required: true })} />
              </div>
              <div className="field-full">
                <label>Description</label>
                <textarea
                  rows="3"
                  {...register("description", { required: true })}
                ></textarea>
              </div>
              <div>
                <label>Venue</label>
                <input
                  {...register("venue", { required: true })}
                  placeholder="e.g. HALL1"
                />
              </div>
              <div>
                <label>Day</label>
                <select {...register("day", { required: true })}>
                  <option value="">Select day</option>
                  <option>Day 1</option>
                  <option>Day 2</option>
                  <option>Day 3</option>
                </select>
              </div>
              <div>
                <label>Capacity (1–20)</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  {...register("capacity", {
                    required: true,
                    valueAsNumber: true,
                  })}
                />
              </div>
              <div>
                <label>Entry fee (PKR 0–6,500)</label>
                <input
                  type="number"
                  min="0"
                  max="6500"
                  {...register("fee", { required: true, valueAsNumber: true })}
                />
              </div>
              <div>
                <label>Opening time</label>
                <input
                  type="datetime-local"
                  {...register("openingAt", { required: true })}
                />
              </div>
              <div>
                <label>Closing time</label>
                <input
                  type="datetime-local"
                  {...register("closingAt", { required: true })}
                />
              </div>
              <div className="field-full">
                <button className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting
                    ? "Saving..."
                    : editing
                      ? "Save"
                      : "Create Event"}
                </button>
              </div>
            </form>
          </section>
          {error && <div className="alert alert-danger mt-3">{error}</div>}
          {message && <div className="alert alert-success mt-3">{message}</div>}
          <section className="settings-card">
            <div className="panel-heading">
              <div>
                <h2>Your events</h2>
                <p>Only your own event records appear here.</p>
              </div>
              <span className="count-chip">{events.length} total</span>
            </div>
            {events.length === 0 ? (
              <div className="empty-state">
                No events yet. Create your first draft.
              </div>
            ) : (
              <>
                <input
                  className="form-control mb-3"
                  aria-label="Title or code"
                  placeholder="Search by title or code"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)} />
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>State</th>
                        <th>Fee</th>
                        <th>Schedule</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.filter((e) => `${e.title} ${e.code}`.toLowerCase().includes(search.trim().toLowerCase())).map((event) => (
                        <tr key={event._id}>
                          <td>
                            <strong>{event.title}</strong>
                            <small>
                              {event.code} · {event.format}
                            </small>
                          </td>
                          <td>
                            <span
                              className={`state-pill ${event.state.toLowerCase()}`}
                            >
                              {event.state}
                            </span>
                          </td>
                          <td>{event.fee === 0 ? "Free" : `PKR ${event.fee}`}</td>
                          <td>{formatDate(event.openingAt)} to {formatDate(event.closingAt)}</td>
                          <td>
                            <div className="table-actions">
                              <button onClick={() => startEdit(event)} title="Edit">
                                <i className="bi bi-pencil"></i>
                              </button>
                              {!event.published ? (
                                <button
                                  onClick={() => action(event._id, "publish")}
                                  title="Publish"
                                >
                                  Publish
                                </button>
                              ) : event.state === "Upcoming" ? (
                                <button
                                  onClick={() => action(event._id, "unpublish")}
                                  title="Unpublish"
                                >
                                  Unpublish
                                </button>
                              ) : (
                                <span className="muted">—</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      </DashboardLayout>
  );
}