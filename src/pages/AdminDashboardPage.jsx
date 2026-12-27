
import { useCallback, useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Icon from "../components/Icon.jsx";
import { apiRequest, imageUrl, SOCKET_URL } from "../services/api.js";

const categories = [
  "Road damage",
  "Waste & garbage",
  "Water issues",
  "Street lighting",
  "Drainage",
  "Other",
];

const statuses = ["Pending", "In Progress", "Resolved", "Rejected"];

const defaultStats = {
  total: 0,
  pending: 0,
  inProgress: 0,
  resolved: 0,
  rejected: 0,
};

const markerIcon = new L.Icon({
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function statusClass(status) {
  return (status || "Pending").toLowerCase().replaceAll(" ", "-");
}

export default function AdminDashboardPage({
  token,
  admin,
  onLogout,
  onAuthExpired,
}) {
  const [stats, setStats] = useState(defaultStats);
  const [complaints, setComplaints] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 0,
    total: 0,
  });

  const [filters, setFilters] = useState({
    search: "",
    status: "",
    category: "",
    sort: "newest",
    page: 1,
  });

  const [settledSearch, setSettledSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [notice, setNotice] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);

  const mapComplaints = useMemo(() => {
    return complaints.filter((complaint) => {
      const latitude = Number(complaint.latitude);
      const longitude = Number(complaint.longitude);

      return (
        complaint.latitude !== null &&
        complaint.latitude !== undefined &&
        complaint.longitude !== null &&
        complaint.longitude !== undefined &&
        Number.isFinite(latitude) &&
        Number.isFinite(longitude) &&
        latitude >= -90 &&
        latitude <= 90 &&
        longitude >= -180 &&
        longitude <= 180
      );
    });
  }, [complaints]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSettledSearch(filters.search.trim());
      setFilters((current) => ({ ...current, page: 1 }));
    }, 300);

    return () => window.clearTimeout(timer);
  }, [filters.search]);

  const loadDashboard = useCallback(
    async (signal) => {
      setRefreshing(true);

      try {
        const query = new URLSearchParams({
          page: String(filters.page),
          limit: "20",
          sort: filters.sort,
        });

        if (settledSearch) query.set("search", settledSearch);
        if (filters.status) query.set("status", filters.status);
        if (filters.category) query.set("category", filters.category);

        const [listPayload, statsPayload] = await Promise.all([
          apiRequest(`/api/complaints?${query}`, { token, signal }),
          apiRequest("/api/complaints/stats/overview", { token, signal }),
        ]);

        setComplaints(listPayload.data || []);
        setPagination(
          listPayload.pagination || {
            page: 1,
            totalPages: 0,
            total: 0,
          },
        );

        setStats({ ...defaultStats, ...(statsPayload.data || {}) });
        setError("");

        setSelected((current) => {
          if (!current) return null;

          return (
            (listPayload.data || []).find(
              (item) => item._id === current._id,
            ) || current
          );
        });
      } catch (loadError) {
        if (loadError.name === "AbortError") return;

        if (loadError.status === 401) {
          onAuthExpired();
          return;
        }

        setError(loadError.message || "Could not load complaint data.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      filters.category,
      filters.page,
      filters.sort,
      filters.status,
      onAuthExpired,
      settledSearch,
      token,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();

    loadDashboard(controller.signal);

    return () => controller.abort();
  }, [loadDashboard]);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
    });

    const refreshComplaints = (payload) => {
      setNotice(
        payload?.complaintId
          ? `New report received: ${payload.complaintId}`
          : "Complaint information updated.",
      );

      loadDashboard();
    };

    const updateStats = (nextStats) => {
      if (nextStats && typeof nextStats.total === "number") {
        setStats({ ...defaultStats, ...nextStats });
      }
    };

    socket.on("connect", () => setSocketConnected(true));
    socket.on("disconnect", () => setSocketConnected(false));
    socket.on("newComplaint", refreshComplaints);
    socket.on("complaintUpdated", () => loadDashboard());
    socket.on("dashboardStatsUpdated", updateStats);

    return () => socket.disconnect();
  }, [loadDashboard]);

  const statCards = useMemo(
    () => [
      {
        label: "Total complaints",
        value: stats.total,
        icon: "file",
        tone: "stat-blue",
      },
      {
        label: "Pending",
        value: stats.pending,
        icon: "clock",
        tone: "stat-amber",
      },
      {
        label: "In progress",
        value: stats.inProgress,
        icon: "arrow",
        tone: "stat-blue",
      },
      {
        label: "Resolved",
        value: stats.resolved,
        icon: "check",
        tone: "stat-green",
      },
      {
        label: "Rejected",
        value: stats.rejected,
        icon: "trash",
        tone: "stat-amber",
      },
    ],
    [stats],
  );

  function updateFilter(name, value) {
    setFilters((current) => ({
      ...current,
      [name]: value,
      page: 1,
    }));
  }

  function openComplaint(complaint) {
    setSelected(complaint);

    setDraft({
      status: complaint.status,
      priority: complaint.priority,
      resolutionNotes: complaint.resolutionNotes || "",
      assignedDepartment: complaint.assignedDepartment || "",
    });

    setNotice("");
  }

  async function saveComplaintChanges(event) {
    event.preventDefault();

    if (!selected || !draft) return;

    setSaving(true);
    setError("");

    try {
      const payload = await apiRequest(
        `/api/complaints/${encodeURIComponent(selected.complaintId)}/status`,
        {
          method: "PUT",
          token,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        },
      );

      setSelected(payload.data);
      setNotice(`Complaint ${payload.data.complaintId} was updated.`);

      await loadDashboard();
    } catch (saveError) {
      if (saveError.status === 401) {
        onAuthExpired();
        return;
      }

      setError(saveError.message || "Could not update this complaint.");
    } finally {
      setSaving(false);
    }
  }

  async function removeComplaint(complaint) {
    const confirmed = window.confirm(
      `Delete complaint ${complaint.complaintId}? This cannot be undone.`,
    );

    if (!confirmed) return;

    setDeletingId(complaint._id);
    setError("");

    try {
      await apiRequest(
        `/api/complaints/${encodeURIComponent(complaint.complaintId)}`,
        {
          method: "DELETE",
          token,
        },
      );

      if (selected?._id === complaint._id) {
        setSelected(null);
        setDraft(null);
      }

      setNotice(`Complaint ${complaint.complaintId} was deleted.`);

      await loadDashboard();
    } catch (deleteError) {
      if (deleteError.status === 401) {
        onAuthExpired();
        return;
      }

      setError(deleteError.message || "Could not delete this complaint.");
    } finally {
      setDeletingId("");
    }
  }

  return (
    <main className="admin-page content-width">
      <div className="admin-heading">
        <div>
          <div className="eyebrow">COMMUNITY REPORTING OVERVIEW</div>
          <h1>Admin dashboard</h1>
          <p>
            Review incoming reports and keep complaint status up to date.
          </p>
        </div>

        <div className="admin-heading-actions">
          <span
            className={`connection-indicator ${
              socketConnected ? "connected" : ""
            }`}
          >
            <i />
            {socketConnected
              ? "Live updates on"
              : "Connecting to live updates"}
          </span>

          <button
            className="button admin-refresh"
            onClick={() => loadDashboard()}
            disabled={refreshing}
          >
            <Icon
              name="arrow"
              size={16}
              className={refreshing ? "refresh-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div className="admin-notice" role="status">
          <Icon name="check" size={16} />
          {notice}
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      {error && (
        <div className="form-message error-message admin-error" role="alert">
          <span>!</span>
          {error}
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      <section
        className="admin-stats-grid"
        aria-label="Complaint statistics"
      >
        {statCards.map((card) => (
          <article
            className="admin-stat-card card-surface"
            key={card.label}
          >
            <span className={`stat-icon ${card.tone}`}>
              <Icon name={card.icon} size={19} />
            </span>

            <span className="admin-stat-value">
              {loading ? "—" : card.value}
            </span>

            <span className="admin-stat-label">{card.label}</span>
          </article>
        ))}
      </section>

      <section
        className="card-surface"
        style={{ padding: "22px", marginBottom: "24px" }}
      >
        <div style={{ marginBottom: "16px" }}>
          <h2 style={{ margin: "0 0 6px" }}>Complaint locations map</h2>
          <p style={{ margin: 0, color: "#64748b" }}>
            Locations of complaints on the current filtered page.
          </p>
        </div>

        {mapComplaints.length === 0 ? (
          <div className="admin-empty">
            <h3>No mapped complaints available</h3>
            <p>
              Complaints with selected map coordinates will appear here.
            </p>
          </div>
        ) : (
          <>
            <div
              style={{
                height: "400px",
                width: "100%",
                borderRadius: "12px",
                overflow: "hidden",
                zIndex: 0,
              }}
            >
              <MapContainer
                center={[
                  Number(mapComplaints[0].latitude),
                  Number(mapComplaints[0].longitude),
                ]}
                zoom={12}
                scrollWheelZoom={true}
                style={{ height: "100%", width: "100%" }}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {mapComplaints.map((complaint) => (
                  <Marker
                    key={complaint._id}
                    position={[
                      Number(complaint.latitude),
                      Number(complaint.longitude),
                    ]}
                    icon={markerIcon}
                  >
                    <Popup>
                      <strong>{complaint.complaintId}</strong>
                      <br />
                      {complaint.category}
                      <br />
                      Status: {complaint.status}
                      <br />
                      {complaint.location}
                      <br />
                      <button
                        type="button"
                        onClick={() => openComplaint(complaint)}
                        style={{
                          marginTop: "8px",
                          padding: "6px 10px",
                          cursor: "pointer",
                        }}
                      >
                        View complaint
                      </button>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>

            <p style={{ marginTop: "12px", color: "#64748b" }}>
              Showing {mapComplaints.length} mapped complaint(s).
            </p>
          </>
        )}
      </section>

      <section className="admin-list-card card-surface">
        <div className="admin-list-heading">
          <div>
            <h2>Complaint management</h2>
            <p>
              {pagination.total} reports in the database · signed in as{" "}
              {admin?.username}
            </p>
          </div>
        </div>

        <div className="admin-filters">
          <label className="admin-search">
            <Icon name="search" size={17} />
            <input
              aria-label="Search complaints"
              placeholder="Search ID, name, category, or location"
              value={filters.search}
              onChange={(event) =>
                updateFilter("search", event.target.value)
              }
            />
          </label>

          <label className="admin-filter">
            <span className="visually-hidden">Filter by status</span>
            <select
              value={filters.status}
              onChange={(event) =>
                updateFilter("status", event.target.value)
              }
            >
              <option value="">All statuses</option>
              {statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>

          <label className="admin-filter">
            <span className="visually-hidden">Filter by category</span>
            <select
              value={filters.category}
              onChange={(event) =>
                updateFilter("category", event.target.value)
              }
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>

          <label className="admin-filter">
            <span className="visually-hidden">Sort complaints</span>
            <select
              value={filters.sort}
              onChange={(event) =>
                updateFilter("sort", event.target.value)
              }
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>
        </div>

        {loading ? (
          <div className="admin-empty">
            <span className="admin-loader" />
            <strong>Loading complaints</strong>
            <p>Fetching current reports and dashboard statistics.</p>
          </div>
        ) : complaints.length === 0 ? (
          <div className="admin-empty">
            <span className="empty-icon">
              <Icon name="file" size={23} />
            </span>
            <h3>No complaints found</h3>
            <p>
              {pagination.total === 0
                ? "New community reports will appear here."
                : "Try changing the search or filters."}
            </p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Complaint</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Reported</th>
                  <th>
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>

              <tbody>
                {complaints.map((complaint) => (
                  <tr key={complaint._id}>
                    <td>
                      <button
                        className="complaint-table-link"
                        onClick={() => openComplaint(complaint)}
                      >
                        <strong>{complaint.complaintId}</strong>
                        <span>{complaint.fullName}</span>
                      </button>
                    </td>

                    <td>{complaint.category}</td>

                    <td className="admin-location-cell">
                      {complaint.location}
                    </td>

                    <td>
                      <span
                        className={`status-pill ${statusClass(
                          complaint.status,
                        )}`}
                      >
                        <span />
                        {complaint.status}
                      </span>
                    </td>

                    <td>{formatDate(complaint.createdAt)}</td>

                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          onClick={() => openComplaint(complaint)}
                          aria-label={`View complaint ${complaint.complaintId}`}
                        >
                          View
                        </button>

                        <button
                          type="button"
                          className="delete-action"
                          disabled={deletingId === complaint._id}
                          onClick={() => removeComplaint(complaint)}
                          aria-label={`Delete complaint ${complaint.complaintId}`}
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && pagination.totalPages > 1 && (
          <div className="admin-pagination">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>

            <div>
              <button
                type="button"
                disabled={filters.page <= 1}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page - 1,
                  }))
                }
              >
                Previous
              </button>

              <button
                type="button"
                disabled={filters.page >= pagination.totalPages}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page + 1,
                  }))
                }
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {selected && draft && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelected(null);
              setDraft(null);
            }
          }}
        >
          <section
            className="admin-detail-modal card-surface"
            role="dialog"
            aria-modal="true"
            aria-labelledby="complaint-detail-title"
          >
            <div className="detail-modal-header">
              <div>
                <span className="result-label">COMPLAINT DETAILS</span>
                <h2 id="complaint-detail-title">
                  {selected.complaintId}
                </h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={() => {
                  setSelected(null);
                  setDraft(null);
                }}
                aria-label="Close complaint details"
              >
                ×
              </button>
            </div>

            <div className="detail-modal-scroll">
              <div className="admin-detail-grid">
                <div>
                  <span>REPORTED BY</span>
                  <strong>{selected.fullName}</strong>
                </div>

                <div>
                  <span>EMAIL</span>
                  <a href={`mailto:${selected.email}`}>
                    {selected.email}
                  </a>
                </div>

                <div>
                  <span>CATEGORY</span>
                  <strong>{selected.category}</strong>
                </div>

                <div>
                  <span>LOCATION</span>
                  <strong>{selected.location}</strong>
                </div>

                <div>
                  <span>REPORTED</span>
                  <strong>{formatDate(selected.createdAt)}</strong>
                </div>

                <div>
                  <span>LAST UPDATED</span>
                  <strong>{formatDate(selected.updatedAt)}</strong>
                </div>

                <div className="admin-detail-description">
                  <span>DESCRIPTION</span>
                  <p>{selected.description}</p>
                </div>
              </div>

              {selected.latitude != null &&
                selected.longitude != null && (
                  <div style={{ marginBottom: "20px" }}>
                    <strong>Complaint coordinates</strong>
                    <p>
                      {selected.latitude}, {selected.longitude}
                    </p>
                  </div>
                )}

              {selected.image && (
                <div className="admin-detail-image">
                  <span>ATTACHED IMAGE</span>
                  <a
                    href={imageUrl(selected.image)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img
                      src={imageUrl(selected.image)}
                      alt={`Complaint ${selected.complaintId}`}
                    />
                  </a>
                </div>
              )}

              <form
                className="admin-edit-form"
                onSubmit={saveComplaintChanges}
              >
                <h3>Update complaint</h3>

                <div className="admin-edit-grid">
                  <label className="field">
                    <span>Status</span>
                    <select
                      value={draft.status}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          status: event.target.value,
                        }))
                      }
                    >
                      {statuses.map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </label>

                  <label className="field">
                    <span>Assigned department</span>
                    <input
                      maxLength={120}
                      value={draft.assignedDepartment}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          assignedDepartment: event.target.value,
                        }))
                      }
                      placeholder="Optional"
                    />
                  </label>

                  <label className="field full-field">
                    <span>Resolution notes</span>
                    <textarea
                      rows="3"
                      maxLength={2000}
                      value={draft.resolutionNotes}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          resolutionNotes: event.target.value,
                        }))
                      }
                      placeholder="Add internal resolution notes..."
                    />
                  </label>
                </div>

                {selected.resolutionNotes && (
                  <p className="current-resolution">
                    <strong>Saved notes:</strong>{" "}
                    {selected.resolutionNotes}
                  </p>
                )}

                <div className="admin-detail-actions">
                  <button
                    type="button"
                    className="button admin-refresh"
                    onClick={() => removeComplaint(selected)}
                    disabled={deletingId === selected._id}
                  >
                    <Icon name="trash" size={15} />
                    Delete
                  </button>

                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save changes"}
                    <Icon name="check" size={16} />
                  </button>
                </div>
              </form>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
