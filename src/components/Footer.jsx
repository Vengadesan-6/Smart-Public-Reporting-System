import Icon from "./Icon.jsx";

export default function Footer({ onNavigate }) {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <div className="footer-name"><span className="brand-mark"><Icon name="shield" size={21} /></span><strong>Smart<span>Public</span></strong></div>
          <p>A better city starts with a conversation.<br />Your voice helps make it happen.</p>
        </div>
        <div className="footer-links">
          <strong>Explore</strong>
          <button onClick={() => onNavigate("report")}>Report an issue</button>
          <button onClick={() => onNavigate("track")}>Track a complaint</button>
          <button onClick={() => onNavigate("about")}>About the project</button>
        </div>
        <div className="footer-contact">
          <strong>Get in touch</strong>
          <a href="mailto:hello@smartpublic.city"><Icon name="mail" size={16} /> hello@smartpublic.city</a>
          <span className="footer-note">For emergencies, please contact your local emergency services.</span>
        </div>
      </div>
      <div className="footer-bottom"><span>© 2026 Smart Public Reporting System.</span><span>Community-powered. City-focused.</span></div>
    </footer>
  );
}
