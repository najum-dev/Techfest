import React, { useContext, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useContext as useContext2 } from "react";
import { UserContext } from "../context/UserContext.jsx";
import { handleGetAdminStatsFunction, handleGetFestivalFunction } from "../api.js";

export default function Appeals() {
  const { id: appealId } = useParams();
  const { user } = useContext2(UserContext);
  const navigate = useNavigate();
  const [appeal, setAppeal] = useState(null);
  const [appealsList, setAppealsList] = useState([]);
  const [error, setError] = useState("");
  const [mode, setMode] = useState("list"); // "list" or "ruling"
  const [form, setForm] = useState({ captainId: "", criterion: "", grounds: "", newScore: "", acceptance: null });
  const [message, setMessage] = useState("");
  const [festival, setFestival] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([handleGetAdminStatsFunction(), handleGetFestivalFunction()])
      .then(([a, b]) => {
        if (active) {
          setFestival(b.data.festival);
          // Load appeals data - in a real implementation, this would be a dedicated API
          setAppealsList(a.data?.appeals || []);
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Unable to load appeals.");
      });
    return () => { active = false; };
  }, []);

  if (appealId && mode === "ruling") {
    // Show specific appeal ruling form
    const appeal = appealsList.find((a) => a.id === appealId);
    if (!appeal) {
      return <p>Appeal not found.</p>;
    }

    return (
      <div className="padding-panel">
        <h1>Appeal Ruling</h1>
        <p>Appeal: {appeal.criterion} by Captain {appeal.captainId}</p>
        <p>Grounds: {appeal.grounds}</p>
        <p>
          Acceptance: {"Yes" + (appeal.acceptance === false ? " (Rejected)" : "")}
        </p>
        <p>
          New Score: {"N/A" + (appeal.newScore !== undefined ? ` (${appeal.newScore})` : "")}
        </p>
        <p>Decision: {"Accepted" + (appeal.acceptance ? " (new ranking published)" : " (ranking intact)")}</p>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await API.post(`/appeals/${appealId}/ruling`, {
                reason: form.reason,
                acceptance: form.acceptance,
                newScore: form.newScore,
              });
              setMessage(res.data.message || "Ruling applied.");
              setMode("list");
              setForm({ captainId: "", criterion: "", grounds: "", newScore: "", acceptance: null });
              navigate("/appeals");
            } catch (err) {
              setError(err.response?.data?.message || "Ruling failed.");
            }
          }}
        >
          <h3>Apply Ruling</h3>
          <label>
            Reason (required):
            <textarea
              rows={3}
              value={form.reason || ""}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              required
            ></textarea>
          </label>
          <label>
            Acceptance:
            <select
              value={form.acceptance}
              onChange={(e) => setForm({ ...form, acceptance: e.target.value === "true" })}
            >
              <option value="">-- Select --</option>
              <option value="true">Accept</option>
              <option value="false">Reject</option>
            </select>
          </label>
          <label>
            New Score (0-100, if accepting):
            <input
              type="number"
              min="0"
              max="100"
              value={form.newScore || ""}
              onChange={(e) => setForm({ ...form, newScore: e.target.value })}
            />
          </label>
          <button type="submit" className="btn btn-primary">
            Apply Ruling
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setMode("list")}
          >
            Back to Appeals List
          </button>
        </form>
      </div>
    );
  }

  // List mode - show all appeals
  return (
    <div className="padding-panel">
      <h1>Appeals Management</h1>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="appeals-toolbar">
        <select
          onChange={(e) => setMode(e.target.value)}
          className="select-style"
        >
          <option value="list">All Appeals</option>
          <option value="ruling">Ruling Appeal {appealId || ""}</option>
        </select>

        <button
          className="btn btn-primary"
          onClick={() => setMode("ruling")}
          disabled={!appealId}
        >
          Apply Ruling
        </button>
        <button
          className="btn btn-outline"
          onClick={() => navigate("/")}
        >
          Back
        </button>
      </div>

      {mode === "list" && (
        <div className="appeals-list">
          {appealsList.length === 0 ? (
            <p>No appeals found.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Captain ID</th>
                  <th>Criterion</th>
                  <th>Grounds</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {appealsList.map((a) => (
                  <tr key={a.id}>
                    <td>{a.captainId}</td>
                    <td>{a.criterion}</td>
                    <td>{a.grounds.substring(0, 50)}{a.grounds.length > 50 ? "..." : ""}</td>
                    <td>{a.acceptance ? "Accepted" : a.acceptance === false ? "Rejected" : "Pending"}</td>
                    <td>
                      <button
                        className="btn btn-sm btn-outline"
                        onClick={() => setMode("ruling")}
                      >
                        Ruling
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {mode === "ruling" && appealId && (
        <div>
          <p>Ruling appeal: {appealId}</p>
          <p>No appeal selected.</p>
        </div>
      )}
    </div>
  );
}