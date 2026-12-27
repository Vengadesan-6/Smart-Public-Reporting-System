
import { useCallback, useEffect, useState } from "react";
import { io } from "socket.io-client";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import HomePage from "./pages/HomePage.jsx";
import ReportPage from "./pages/ReportPage.jsx";
import TrackPage from "./pages/TrackPage.jsx";
import AboutPage from "./pages/AboutPage.jsx";
import AdminLoginPage from "./pages/AdminLoginPage.jsx";
import AdminDashboardPage from "./pages/AdminDashboardPage.jsx";
import { API_BASE, SOCKET_URL, apiRequest } from "./services/api.js";

const ADMIN_TOKEN_KEY = "smartpublic.admin.session";

const emptyStats = {
  total: 0,
  pending: 0,
  inProgress: 0,
  resolved: 0,
  rejected: 0,
};

function pageFromHash() {
  const match = window.location.hash.match(/^#\/(home|report|track|about|admin\/login|admin\/dashboard)$/);
  if (match?.[1] === "admin/login") return "admin-login";
  if (match?.[1] === "admin/dashboard") return "admin-dashboard";
  return match ? match[1] : "home";
}

function storedAdminToken() {
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export default function App() {
  const [page, setPage] = useState(pageFromHash);
  const [stats, setStats] = useState(emptyStats);
  const [trackingId, setTrackingId] = useState("");
  const [suggestedCategory, setSuggestedCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [adminToken, setAdminToken] = useState(storedAdminToken);
  const [admin, setAdmin] = useState(null);
  const [authVerifying, setAuthVerifying] = useState(Boolean(storedAdminToken()));

  const fetchPublicStats = useCallback(async () => {
    try {
      const statsPayload = await apiRequest("/api/complaints/stats/overview");
      setStats({ ...emptyStats, ...(statsPayload.data || {}) });
      setApiError("");
    } catch (error) {
      setApiError(error.message || "Backend connection failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPublicStats();
  }, [fetchPublicStats]);

  useEffect(() => {
    const socket = io(SOCKET_URL, { transports: ["websocket", "polling"] });
    socket.on("dashboardStatsUpdated", (nextStats) => {
      if (nextStats && typeof nextStats.total === "number") {
        setStats({ ...emptyStats, ...nextStats });
        setApiError("");
        setLoading(false);
      }
    });
    return () => socket.disconnect();
  }, []);

  useEffect(() => {
    const syncPage = () => setPage(pageFromHash());
    window.addEventListener("hashchange", syncPage);
    return () => window.removeEventListener("hashchange", syncPage);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page]);

  const navigateTo = useCallback((destination, category = "") => {
    const nextPage = destination === "admin"
      ? adminToken ? "admin-dashboard" : "admin-login"
      : destination;
    setSuggestedCategory(category);
    if (nextPage !== "track") setTrackingId("");
    setPage(nextPage);
    const hashPage = nextPage === "admin-login"
      ? "admin/login"
      : nextPage === "admin-dashboard"
        ? "admin/dashboard"
        : nextPage;
    if (window.location.hash !== `#/${hashPage}`) {
      window.location.hash = `/${hashPage}`;
    }
  }, [adminToken]);

  useEffect(() => {
    const navigate = (event) => navigateTo(event.detail);
    window.addEventListener("app:navigate", navigate);
    return () => window.removeEventListener("app:navigate", navigate);
  }, [navigateTo]);

  useEffect(() => {
    if (!adminToken) {
      setAdmin(null);
      setAuthVerifying(false);
      return;
    }

    let active = true;
    setAuthVerifying(true);
    apiRequest("/api/admin/me", { token: adminToken })
      .then((payload) => {
        if (!active) return;
        setAdmin(payload.admin);
        setAuthVerifying(false);
      })
      .catch(() => {
        if (!active) return;
        try {
          window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
        } catch {
          // The in-memory session is still cleared if browser storage is unavailable.
        }
        setAdminToken("");
        setAdmin(null);
        setAuthVerifying(false);
        if (pageFromHash() === "admin-dashboard") {
          window.location.hash = "/admin/login";
        }
      });

    return () => { active = false; };
  }, [adminToken]);

  useEffect(() => {
    if (page === "admin-dashboard" && !adminToken && !authVerifying) {
      navigateTo("admin-login");
    }
  }, [adminToken, authVerifying, navigateTo, page]);

  const handleLogin = useCallback((token, adminUser) => {
    try {
      window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    } catch {
      throw new Error("Browser session storage is unavailable. Admin sign-in cannot be retained.");
    }
    setAdminToken(token);
    setAdmin(adminUser);
    setPage("admin-dashboard");
    window.location.hash = "/admin/dashboard";
  }, []);

  const handleLogout = useCallback(() => {
    try {
      window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch {
      // Clearing in-memory authentication still logs the admin out of this page.
    }
    setAdminToken("");
    setAdmin(null);
    navigateTo("admin-login");
  }, [navigateTo]);

  const handleAuthExpired = useCallback(() => {
    handleLogout();
  }, [handleLogout]);

  async function saveComplaint(details) {
    const formData = new FormData();

    formData.append("fullName", details.name.trim());
    formData.append("email", details.email.trim());
    formData.append("category", details.category);
    formData.append("description", details.description.trim());
    formData.append("location", details.location.trim());

    if (details.latitude != null && details.longitude != null) {
      formData.append("latitude", String(details.latitude));
      formData.append("longitude", String(details.longitude));
    }

    if (details.imageFile) {
      formData.append("image", details.imageFile);
    }

    const response = await fetch(`${API_BASE}/api/complaints`, {
      method: "POST",
      body: formData,
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        payload.error ||
        payload.message ||
        "Complaint submission failed. Please try again."
      );
    }

    const complaint = payload.complaint;

    if (!complaint?.complaintId) {
      throw new Error("Server response did not contain a complaint ID.");
    }

    setTrackingId(complaint.complaintId);
    setSuggestedCategory("");
    setPage("track");

    if (window.location.hash !== "#/track") {
      window.location.hash = "/track";
    }

    await fetchPublicStats();

    return complaint;
  }

  let content;

  if (page === "report") {
    content = (
      <ReportPage
        onSubmit={saveComplaint}
        suggestedCategory={suggestedCategory}
      />
    );
  } else if (page === "track") {
    content = <TrackPage initialId={trackingId} />;
  } else if (page === "about") {
    content = <AboutPage onNavigate={navigateTo} />;
  } else if (page === "admin-login") {
    content = <AdminLoginPage onLogin={handleLogin} onNavigate={navigateTo} />;
  } else if (page === "admin-dashboard") {
    content = authVerifying || !admin
      ? <main className="inner-page content-width"><section className="empty-state card-surface"><h2>Verifying admin session...</h2><p>Please wait while your session is checked.</p></section></main>
      : <AdminDashboardPage
          token={adminToken}
          admin={admin}
          onLogout={handleLogout}
          onAuthExpired={handleAuthExpired}
        />;
  } else {
    content = (
      <HomePage
        stats={stats}
        loading={loading}
        onNavigate={navigateTo}
      />
    );
  }

  return (
    <>
      <Header
        page={page}
        onNavigate={navigateTo}
        adminAuthenticated={Boolean(admin)}
        onLogout={handleLogout}
      />

      {apiError && (
        <div className="storage-warning" role="alert">
          Backend connection: {apiError}
        </div>
      )}

      <div className="page-content" key={page}>
        {content}
      </div>

      <Footer onNavigate={navigateTo} />
    </>
  );
}

