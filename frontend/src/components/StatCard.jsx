import React from "react";
export default function StatCard({ label, value, icon, note }) {
  return (
    <div className="stat-card">
      <div className="stat-card-top">
        <span>{label}</span>
        <span className="stat-icon">
          <i className={`bi ${icon}`}></i>
        </span>
      </div>
      <strong>{value ?? 0}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}
