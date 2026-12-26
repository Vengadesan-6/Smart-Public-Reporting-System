import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";

const links = [
  { id: "home", label: "Home" },
  { id: "report", label: "Report issue" },
  { id: "track", label: "Track complaint" },
  { id: "about", label: "About" },
  { id: "admin", label: "Admin" },
];

export default function Header({ page, onNavigate, adminAuthenticated = false, onLogout }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [page]);

  function navigate(id) {
    setMobileOpen(false);
    onNavigate(id);
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" onClick={() => navigate("home")} aria-label="Go to home">
          <span className="brand-mark"><Icon name="shield" size={23} /></span>
          <span className="brand-copy">
            <strong>Smart<span>Public</span></strong>
            <small>REPORTING SYSTEM</small>
          </span>
        </button>
        <nav id="main-navigation" className={`desktop-nav ${mobileOpen ? "nav-open" : ""}`} aria-label="Main navigation">
          {links.map((link) => (
            <button
              key={link.id}
              className={`nav-link ${link.id === "admin" ? page.startsWith("admin-") ? "active" : "" : page === link.id ? "active" : ""}`}
              onClick={() => navigate(link.id)}
            >
              {link.id === "admin" && adminAuthenticated ? "Dashboard" : link.label}
            </button>
          ))}
        </nav>
        <button className="header-cta" onClick={() => navigate("report")}>
          <span>Report an issue</span><Icon name="arrow" size={16} />
        </button>
        {adminAuthenticated && (
          <button className="header-logout" onClick={onLogout} type="button">Log out</button>
        )}
        <button
          className="mobile-menu-trigger"
          onClick={() => setMobileOpen((open) => !open)}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          aria-controls="main-navigation"
        >
          <Icon name="menu" size={20} />
        </button>
      </div>
    </header>
  );
}
