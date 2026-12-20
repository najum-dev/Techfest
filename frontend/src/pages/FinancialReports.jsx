import React, { useContext, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { handleGetAdminStatsFunction, handleGetFestivalFunction } from "../api.js";

export default function FinancialReports() {
  const { user } = useContext(UserContext);
  const [stats, setStats] = useState(null);
  const [festival, setFestival] = useState(null);
  const [error, setError] = useState("");
  const [reportType, setReportType] = useState("summary");
  const [eventFilter, setEventFilter] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([handleGetAdminStatsFunction(), handleGetFestivalFunction()])
      .then(([a, b]) => {
        if (active) {
          setStats(a.data);
          setFestival(b.data.festival);
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Unable to load financial reports.");
      });
    return () => { active = false; };
  }, []);

  const computeFinancialSummary = (entries) => {
    let verifiedReceipts = 0;
    let refundsPaid = 0;
    let refundsOutstanding = 0;
    const statusCounts = {};

    for (const e of entries) {
      const s = e.status;
      statusCounts[s] = (statusCounts[s] || 0) + 1;

      if (e.paymentStatus === "Verified" && e.paymentAmount > 0) {
        verifiedReceipts += e.paymentAmount;
      }

      if (e.refundAmount && e.refundAmount > 0) {
        refundsPaid += e.refundAmount;
      }

      if (e.paymentStatus === "Verified" && e.paymentAmount > 0) {
        const alreadyRefunded = e.refundAmount || 0;
        const outstanding = (e.paymentAmount - alreadyRefunded);
        if (outstanding > 0) {
          refundsOutstanding += outstanding;
        }
      }
    }

    const totalReceipts = verifiedReceipts;
    const netCashRetained = totalReceipts - refundsPaid;

    return {
      statusCounts,
      verifiedReceipts: Number(verifiedReceipts.toFixed(2)),
      refundsPaid: Number(refundsPaid.toFixed(2)),
      refundsOutstanding: Number(refundsOutstanding.toFixed(2)),
      netCashRetained: Number(netCashRetained.toFixed(2)),
      totalEntries: entries.length,
    };
  };

  let summary = {};
  let filteredEntries = [];

  if (eventFilter && eventFilter !== "all") {
    filteredEntries = (stats?.events?.[eventFilter] || []).filter(e => e.paymentStatus);
  } else {
    // Flatten all entries from all events
    filteredEntries = [];
  }

  if (stats && stats.events) {
    summary = computeFinancialSummary(Object.values(stats.events).flat());
  }

  return (
    <DashboardLayout
      role="admin"
      user={user}
      title="Financial Reports"
      subtitle="Entry counts, receipts, refunds and net cash retained"
    >
      <div className="padding-panel">
        <h1>Financial Reports</h1>

        <div className="filter-bar">
          <select
            onChange={(e) => setReportType(e.target.value)}
            className="select-style"
          >
            <option value="summary">Summary (All Events)</option>
            {festival && Object.keys(festival.events || {}).map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <select
            onChange={(e) => setEventFilter(e.target.value)}
            className="select-style"
          >
            <option value="all">Filter by Event</option>
            {festival && Object.keys(festival.events || {}).map((k) => (
              <option key={k} value={k}>
                {festival.events[k][0]?.title || k}
              </option>
            ))}
          </select>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        <div className="summary-grid">
          <div className="summary-card">
            <h3>Entry Counts by Status</h3>
            {summary.statusCounts && Object.entries(summary.statusCounts).map(([status, count]) => (
              <div key={status} className="status-item">
                <span>{status}: {count}</span>
              </div>
            ))}
          </div>
          <div className="summary-card">
            <h3>Verified Receipts</h3>
            <div className="value-large">
              {summary.verifiedReceipts > 0 ? `PKR ${summary.verifiedReceipts}` : "—"}
            </div>
          </div>
          <div className="summary-card">
            <h3>Refunds Paid</h3>
            <div className="value-large">
              {summary.refundsPaid > 0 ? `PKR ${summary.refundsPaid}` : "—"}
            </div>
          </div>
          <div className="summary-card">
            <h3>Refunds Outstanding</h3>
            <div className="value-large">
              {summary.refundsOutstanding > 0 ? `PKR ${summary.refundsOutstanding}` : "—"}
            </div>
          </div>
          <div className="summary-card">
            <h3>Net Cash Retained</h3>
            <div className="value-large highlight">
              {summary.netCashRetained >= 0 ? `PKR ${summary.netCashRetained}` : "—"}
            </div>
          </div>
        </div>

        <div className="info-panel">
          <h4>Report Details</h4>
          <p>
            Verified Receipts: Total of all entry payment amounts where paymentStatus is "Verified"
          </p>
          <p>
            Refunds Paid: Total refund amounts recorded on entries
          </p>
          <p>
            Refunds Outstanding: Remaining refund entitlements on verified entries (paymentAmount - refunded)
          </p>
          <p>
            Net Cash Retained: Verified Receipts minus Refunds Paid
          </p>
          <p>
            Total Entries: Count of all entries included in the report
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}