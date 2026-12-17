import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import EventCard from "../components/EventCard.jsx";
import { handleGetEventsFunction } from "../api.js";
export default function Events() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") || "");
  const [format, setFormat] = useState(params.get("format") || "");
  const [state, setState] = useState(params.get("state") || "");
  const [sort, setSort] = useState(params.get("sort") || "default");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ events: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    handleGetEventsFunction({ q: query, format, state, sort, page })
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active)
          setError(err.response?.data?.message || "Unable to load events.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, format, state, sort, page]);
  function change(setter, value) {
    setter(value);
    setPage(1);
  }
  function clear() {
    setQuery("");
    setFormat("");
    setState("");
    setSort("default");
    setPage(1);
    setParams({});
  }
  return (
    <>
      <Navbar />
      <main className="catalog-page">
        <div className="catalog-intro">
          <div className="eyebrow">DISCOVER THE PROGRAM</div>
          <h1>
            Events & experiences<span>.</span>
          </h1>
          <p>
            Find a workshop to build something new or a competition to put your
            ideas to the test.
          </p>
        </div>
        <div className="catalog-toolbar">
          <div className="search-field">
            <i className="bi bi-search"></i>
            <input
              value={query}
              onChange={(e) => change(setQuery, e.target.value)}
              placeholder="Search event title or code..."
            />
          </div>
          <select
            value={format}
            onChange={(e) => change(setFormat, e.target.value)}
          >
            <option value="">All formats</option>
            <option>Workshop</option>
            <option>Competition</option>
          </select>
          <select
            value={state}
            onChange={(e) => change(setState, e.target.value)}
          >
            <option value="">All states</option>
            <option>Open</option>
            <option>Upcoming</option>
            <option>Closed</option>
          </select>
          <select
            value={sort}
            onChange={(e) => change(setSort, e.target.value)}
          >
            <option value="default">Recommended order</option>
            <option value="feeAsc">Fee: low to high</option>
            <option value="feeDesc">Fee: high to low</option>
            <option value="closingAsc">Closing: earliest</option>
            <option value="closingDesc">Closing: latest</option>
          </select>
          <button className="btn btn-outline-soft" onClick={clear}>
            Clear filters
          </button>
        </div>
        <div className="results-line">
          <span>
            <strong>{data.total}</strong> matching events
          </span>
          <span>
            Showing {data.events.length ? (page - 1) * 6 + 1 : 0}–
            {Math.min(page * 6, data.total)} of {data.total}
          </span>
        </div>
        {error && <div className="alert alert-danger">{error}</div>}
        {loading ? (
          <div className="empty-state">Loading events...</div>
        ) : data.events.length ? (
          <div className="event-grid">
            {data.events.map((event) => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <i className="bi bi-calendar2-x"></i>
            <h3>No matching events</h3>
            <p>Try changing your search or filters.</p>
            <button className="btn btn-primary" onClick={clear}>
              Clear filters
            </button>
          </div>
        )}
        {data.pages > 1 && (
          <div className="pagination-row">
            <button
              className="btn btn-outline-soft"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <span>
              Page {page} of {data.pages}
            </span>
            <button
              className="btn btn-outline-soft"
              disabled={page === data.pages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </main>
    </>
  );
}
