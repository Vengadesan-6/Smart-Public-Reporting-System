import { useState } from "react";
import Icon from "../components/Icon.jsx";
import { apiRequest } from "../services/api.js";

export default function AdminLoginPage({ onLogin, onNavigate }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      setError("Enter your admin username and password.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = await apiRequest("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      if (!payload.token || payload.admin?.role !== "Admin") {
        throw new Error("The server returned an invalid admin session.");
      }
      await onLogin(payload.token, payload.admin);
    } catch (loginError) {
      setError(loginError.message || "Sign in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="inner-page admin-login-page content-width">
      <div className="page-intro">
        <div className="eyebrow">AUTHORIZED PERSONNEL ONLY</div>
        <h1>Admin sign in</h1>
        <p>Sign in to review and manage community complaints.</p>
      </div>
      <div className="admin-login-layout">
        <form className="admin-login-card card-surface" onSubmit={handleSubmit} noValidate>
          <div className="login-emblem"><Icon name="shield" size={25} /></div>
          <h2>Welcome back</h2>
          <p className="login-description">Use your configured administrator credentials to continue.</p>
          <label className="field">
            <span>Admin username</span>
            <div className="input-wrap"><Icon name="user" size={17} /><input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} maxLength={128} /></div>
          </label>
          <label className="field">
            <span>Password</span>
            <div className="input-wrap"><Icon name="shield" size={17} /><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} maxLength={1024} /></div>
          </label>
          {error && <div className="form-message error-message" role="alert"><span>!</span>{error}</div>}
          <button className="button button-primary login-submit" type="submit" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in securely"}<Icon name="arrow" size={17} />
          </button>
          <div className="login-security"><Icon name="shield" size={15} /><span>Admin access is protected by a short-lived, signed session.</span></div>
        </form>
        <aside className="login-aside">
          <span className="aside-icon"><Icon name="file" size={19} /></span>
          <h2>One place to keep things moving.</h2>
          <p>Review incoming reports, prioritize issues, and keep status information up to date for the people who reported them.</p>
          <button className="text-link" type="button" onClick={() => onNavigate("home")}>Return to the public site <Icon name="arrow" size={15} /></button>
        </aside>
      </div>
    </main>
  );
}
