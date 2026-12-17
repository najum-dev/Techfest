import React from "react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import EventCard from "../components/EventCard.jsx";
import { handleGetFestivalFunction } from "../api.js";
export default function Home() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    handleGetFestivalFunction()
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active)
          setError(
            err.response?.data?.message ||
              "Unable to load festival information.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  const events = data?.events || [];
  const clock = data?.festival?.clock;
  const upcoming = events
    .filter((event) => event.state === "Upcoming")
    .sort((a, b) => +new Date(a.openingAt) - +new Date(b.openingAt))
    .slice(0, 3);
  return (
    <>
      <Navbar />
      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="live-dot"></span> THREE DAYS · ONE CAMPUS · BIG
              IDEAS
            </div>
            <h1>
              Where ideas
              <br />
              become <span>innovation.</span>
            </h1>
            <p>
              Discover workshops and competitions, meet curious minds, and
              explore what technology can make possible.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary btn-lg" to="/events">
                Explore events <i className="bi bi-arrow-up-right"></i>
              </Link>
              <Link className="btn btn-outline-soft btn-lg" to="/register">
                Join the festival
              </Link>
            </div>
            <div className="hero-footnote">
              <i className="bi bi-calendar-event"></i>
              {data?.festival?.firstDate
                ? new Date(
                    data.festival.firstDate + "T00:00:00",
                  ).toLocaleDateString("en-PK", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : "Festival dates"}{" "}
              <span>·</span> Pakistan Standard Time
            </div>
          </div>
          <div className="hero-art">
            <div className="art-orbit orbit-one"></div>
            <div className="art-orbit orbit-two"></div>
            <div className="art-core">
              <i className="bi bi-cpu"></i>
              <span>
                CREATE
                <br />
                WHAT'S NEXT
              </span>
            </div>
            <div className="art-float float-one">
              <i className="bi bi-code-slash"></i>
            </div>
            <div className="art-float float-two">
              <i className="bi bi-lightbulb"></i>
            </div>
            <div className="art-float float-three">
              <i className="bi bi-robot"></i>
            </div>
            <div className="art-caption">
              TECHNOLOGY · CREATIVITY · COMMUNITY
            </div>
          </div>
        </section>
        <section className="home-strip">
          <div>
            <strong>{data?.publishedCount ?? "—"}</strong>
            <span>Published events</span>
          </div>
          <div>
            <strong>03</strong>
            <span>Festival days</span>
          </div>
          <div>
            <strong>02</strong>
            <span>Event formats</span>
          </div>
          <div>
            <strong>PKT</strong>
            <span>Festival timezone</span>
          </div>
        </section>
        <section className="section-block">
          <div className="section-heading">
            <div>
              <div className="eyebrow">THE PROGRAM</div>
              <h2>Coming up next</h2>
              <p>
                Explore the next scheduled sessions on the festival calendar.
              </p>
            </div>
            <Link to="/events" className="text-link">
              View all events <i className="bi bi-arrow-up-right"></i>
            </Link>
          </div>
          {error ? (
            <div className="alert alert-warning">{error}</div>
          ) : upcoming.length ? (
            <div className="event-grid">
              {upcoming.map((event) => (
                <EventCard key={event._id} event={event} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              No upcoming published events right now.
            </div>
          )}
        </section>
        <section className="home-cta">
          <div>
            <div className="eyebrow">YOUR NEXT IDEA STARTS HERE</div>
            <h2>
              Curiosity belongs
              <br />
              at the center.
            </h2>
            <p>
              Find the right session and be part of the university technology
              community.
            </p>
          </div>
          <Link to="/events" className="btn btn-light btn-lg">
            Browse the program <i className="bi bi-arrow-up-right"></i>
          </Link>
        </section>
      </main>
      <footer className="site-footer">
        <span>© {new Date().getFullYear()} University Technology Festival</span>
        <span>Built for learning, discovery and innovation.</span>
      </footer>
    </>
  );
}
