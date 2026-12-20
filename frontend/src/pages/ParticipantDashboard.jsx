import React, { useContext } from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout.jsx";
import EventCard, { formatDate } from "../components/EventCard.jsx";
import StatCard from "../components/StatCard.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { useReg, Msg } from "../reg.jsx";
import { handleGetMeFunction } from "../api.js";
export default function ParticipantDashboard() {
  const { user } = useContext(UserContext);
  const { data, msg } = useReg("/me");
  const entries = data?.entries || [];
  const confirmed = entries.filter((entry) => entry.status === "Confirmed");
  const waiting = entries.filter((entry) => entry.status === "Waiting");
  const openEvents = (data?.events || [])
    .filter((event) => event.state === "Open")
    .sort(
      (a, b) =>
        new Date(a.closingAt) - new Date(b.closingAt) ||
        (a.code < b.code ? -1 : 1),
    );
  const eventTitle = (entry) =>
    (data?.events || []).find(
      (event) => String(event._id) === String(entry.event),
    )?.title || entry.eventCode;
  return (
    <DashboardLayout
      role="participant"
      user={user}
      title="Participant Dashboard"
      subtitle={`${user.name}, ${user.university}, Division ${user.division}, ${user.email}`}
    >
      <Msg msg={msg} />
      {data && (
        <>
          <div className="stat-grid">
            <StatCard
              label="Confirmed entries"
              value={data.allowance.used}
              icon="bi-check2-circle"
              note={`Limit ${data.allowance.limit} across the festival`}
            />
            <StatCard
              label="Waiting entries"
              value={waiting.length}
              icon="bi-hourglass-split"
              note="Waiting uses no allowance"
            />
            <StatCard
              label="Remaining allowance"
              value={data.allowance.remaining}
              icon="bi-ticket-detailed"
              note="3 minus confirmed"
            />
          </div>
          <div className="panel-section">
            <div className="panel-heading">
              <div>
                <h2>My Statement</h2>
                <p>Original fee, discount, charge and refund details.</p>
              </div>
            </div>
            {data.paymentHistory && (
              <div className="statement-details">
                <div className="statement-row">
                  <span>Original Fee:</span>
                  <span>PKR {data.paymentHistory.originalFee}</span>
                </div>
                <div className="statement-row">
                  <span>Discount:</span>
                  <span>{data.paymentHistory.discount}%</span>
                </div>
                <div className="statement-row">
                  <span>Charge:</span>
                  <span>PKR {data.paymentHistory.charge}</span>
                </div>
                <div className="statement-row">
                  <span>Verified Amount:</span>
                  <span>PKR {data.paymentHistory.verifiedAmount}</span>
                </div>
                <div className="statement-row">
                  <span>Refund Entitlement:</span>
                  <span>PKR {data.paymentHistory.refundEntitlement}</span>
                </div>
                <div className="statement-row">
                  <span>Refund Still Due:</span>
                  <span>PKR {data.paymentHistory.refundStillDue}</span>
                </div>
              </div>
            )}
            {data.pendingPayment && (
              <div className="pending-payment">
                <h4>Pending Payment</h4>
                <p>Reference: {data.pendingPayment.reference}</p>
                <p>Amount: PKR {data.pendingPayment.amount}</p>
                <button className="btn btn-sm btn-primary">
                  Complete Payment
                </button>
              </div>
            )}
          </div>
          <section className="panel-section">
            <div className="panel-heading">
              <div>
                <h2>My confirmations</h2>
                <p>Confirmed places across the festival.</p>
              </div>
              <Link
                to="/participant/registrations"
                className="text-link"
              >
                All registrations <i className="bi bi-arrow-up-right"></i>
              </Link>
            </div>
            {confirmed.length ? (
              <div className="table-responsive">
                <table className="table data-table">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Title</th>
                      <th>Status</th>
                      <th>Confirmed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {confirmed.map((entry) => (
                      <tr key={entry._id}>
                        <td>{entry.eventCode}</td>
                        <td>{eventTitle(entry)}</td>
                        <td>{entry.status}</td>
                        <td>
                          {entry.confirmedAt
                            ? formatDate(entry.confirmedAt)
                            : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No confirmed entries yet.</p>
            )}
          </section>
          <section className="panel-section">
            <div className="panel-heading">
              <div>
                <h2>My waiting entries</h2>
                <p>Waiting requests do not reduce your allowance.</p>
              </div>
            </div>
            {waiting.length ? (
              <div className="table-responsive">
                <table className="table data-table">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Title</th>
                      <th>Status</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {waiting.map((entry) => (
                      <tr key={entry._id}>
                        <td>{entry.eventCode}</td>
                        <td>{eventTitle(entry)}</td>
                        <td>{entry.status}</td>
                        <td>
                          {entry.submittedAt
                            ? formatDate(entry.submittedAt)
                            : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No waiting entries.</p>
            )}
          </section>
          <section className="panel-section">
            <div className="panel-heading">
              <div>
                <h2>Open events</h2>
                <p>Browse open events, vacancies, queue size and your status.</p>
              </div>
            </div>
            {!openEvents.length && <p>No events are open now.</p>}
            <div className="event-grid">
              {openEvents.map((event) => (
                <EventCard key={event._id} event={event} />
              ))}
            </div>
          </section>
        </>
      )}
    </DashboardLayout>
  );
}
