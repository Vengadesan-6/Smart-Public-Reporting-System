
import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import Icon from "../components/Icon.jsx";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

const statusSteps = [
  { title: "Report submitted", description: "Your issue has been received." },
  { title: "Under review", description: "The report is being reviewed." },
  { title: "Issue resolved", description: "The reported issue has been addressed." },
];

function dateLabel(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function imageUrl(value) {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_BASE}${value.startsWith("/") ? "" : "/"}${value}`;
}

export default function TrackPage({ initialId = "" }) {
  const [query, setQuery] = useState(initialId);
  const [complaint, setComplaint] = useState(null);
  const [searchedId, setSearchedId] = useState(initialId);
  const [searched, setSearched] = useState(Boolean(initialId));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function searchComplaint(id) {
    const complaintId = id.trim();

    if (!complaintId) {
      setError("Please enter your complaint ID.");
      setComplaint(null);
      setSearched(true);
      return;
    }

    setLoading(true);
    setError("");
    setComplaint(null);
    setSearchedId(complaintId);
    setSearched(true);

    try {
      const response = await fetch(
        `${API_BASE}/api/complaints/${encodeURIComponent(complaintId)}`
      );

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          payload.error ||
          payload.message ||
          "Complaint not found. Please check the ID."
        );
      }

      setComplaint(payload.data);
    } catch (searchError) {
      setError(searchError.message || "Could not fetch this complaint.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialId) {
      setQuery(initialId);
      searchComplaint(initialId);
    }
  }, [initialId]);

  // Join the complaint's Socket.IO room for live status updates.
  useEffect(() => {
    if (!complaint?.complaintId) return;

    const socketUrl =
      import.meta.env.VITE_SOCKET_URL || window.location.origin;

    const socket = io(socketUrl, {
      transports: ["websocket", "polling"],
    });

    socket.on("connect", () => {
      socket.emit("joinComplaintRoom", complaint.complaintId);
    });

    socket.on("complaintUpdated", (payload) => {
      const updated = payload?.data || payload?.complaint || payload;

      if (
        updated?.complaintId === complaint.complaintId ||
        updated?.complaint?.complaintId === complaint.complaintId
      ) {
        setComplaint((current) => ({
          ...current,
          ...(updated.complaint || updated),
        }));
      }
    });

    return () => socket.disconnect();
  }, [complaint?.complaintId]);

  function handleSearch(event) {
    event.preventDefault();
    searchComplaint(query);
  }

  const stage =
    complaint?.status === "Resolved"
      ? 2
      : complaint?.status === "In Progress"
        ? 1
        : 0;

  return (
    <main className="inner-page track-page content-width">
      <div className="page-intro">
        <div className="eyebrow">HERE FOR THE FOLLOW-THROUGH</div>
        <h1>Track your complaint</h1>
        <p>
          Enter the complaint ID you received when you submitted your report.
        </p>
      </div>

      {initialId && (
        <div className="submission-success" role="status">
          <span><Icon name="check" size={16} /></span>
          <p>
            <strong>Your report was submitted successfully.</strong>
            {" "}Save complaint ID <b>{initialId}</b> to check its status later.
          </p>
        </div>
      )}

      <section className="track-search card-surface">
        <div className="track-search-icon">
          <Icon name="search" size={22} />
        </div>

        <div className="track-search-copy">
          <h2>Find your report</h2>
          <p>Your complaint ID looks something like <strong>SPR-...</strong>.</p>
        </div>

        <form className="track-search-form" onSubmit={handleSearch}>
          <label className="visually-hidden" htmlFor="complaint-search">
            Complaint ID
          </label>
          <input
            id="complaint-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Enter complaint ID"
          />
          <button
            className="button button-primary"
            type="submit"
            disabled={loading}
          >
            <Icon name="search" size={17} />
            <span>{loading ? "Searching..." : "Search"}</span>
          </button>
        </form>
      </section>

      {loading && (
        <section className="empty-state card-surface">
          <h2>Finding your report...</h2>
          <p>Please wait while we check the database.</p>
        </section>
      )}

      {!loading && complaint && (
        <section className="complaint-result card-surface" aria-live="polite">
          <div className="result-header">
            <div>
              <span className="result-label">COMPLAINT ID</span>
              <h2>{complaint.complaintId}</h2>
            </div>

            <span
              className={`status-pill ${complaint.status.toLowerCase().replace(" ", "-")}`}
            >
              <span />
              {complaint.status}
            </span>
          </div>

          <div className="timeline">
            {statusSteps.map((step, index) => {
              const complete = index <= stage;
              const current = index === stage;

              return (
                <div
                  key={step.title}
                  className={`timeline-step ${complete ? "complete" : ""} ${current ? "current" : ""}`}
                >
                  <span className="timeline-marker">
                    {complete
                      ? <Icon name="check" size={14} />
                      : index + 1}
                  </span>

                  <div className="timeline-copy">
                    <strong>{step.title}</strong>
                    <p>
                      {current && index === 0
                        ? `Submitted ${dateLabel(complaint.createdAt)}.`
                        : step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="detail-divider" />

          <div className="complaint-details">
            <div>
              <span>ISSUE CATEGORY</span>
              <strong>{complaint.category}</strong>
            </div>

            <div>
              <span>LOCATION</span>
              <strong>
                <Icon name="location" size={15} />
                {complaint.location}
              </strong>
            </div>

            <div>
              <span>REPORTED</span>
              <strong>{dateLabel(complaint.createdAt)}</strong>
            </div>

            <div className="detail-description">
              <span>DESCRIPTION</span>
              <p>{complaint.description}</p>
            </div>
          </div>

          {complaint.image && (
            <div className="result-photo">
              <span>ATTACHED PHOTO</span>
              <img
                src={imageUrl(complaint.image)}
                alt={`Photo attached to complaint ${complaint.complaintId}`}
              />
            </div>
          )}

          <div className="result-footnote">
            <Icon name="clock" size={16} />
            Status updates are received from the project database.
          </div>
        </section>
      )}

      {!loading && error && (
        <section className="empty-state card-surface" aria-live="polite">
          <span className="empty-icon">
            <Icon name="search" size={24} />
          </span>
          <h2>Unable to find your report</h2>
          <p>{error}</p>
          {searchedId && (
            <span className="empty-hint">
              Check your complaint ID and try again.
            </span>
          )}
        </section>
      )}

      {!loading && !complaint && !error && !searched && (
        <section className="track-prompt">
          <span><Icon name="shield" size={17} /></span>
          <p>Search using the complaint ID from your submission.</p>
        </section>
      )}
    </main>
  );
}
