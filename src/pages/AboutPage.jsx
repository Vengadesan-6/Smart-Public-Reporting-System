import Icon from "../components/Icon.jsx";

export default function AboutPage({ onNavigate }) {
  return (
    <main className="inner-page about-page content-width">
      <div className="page-intro"><div className="eyebrow">COMMUNITY-POWERED. CITY-FOCUSED.</div><h1>Better places start<br />with better connections.</h1><p>Smart Public Reporting System makes it easier for neighbors to share what matters and stay informed about the places they call home.</p></div>
      <section className="about-story card-surface"><div className="about-emblem"><Icon name="shield" size={34} /></div><div><div className="eyebrow">THE IDEA IS SIMPLE</div><h2>A little more connected.<br />A little more cared for.</h2><p>Every day, people notice things that could make their neighborhood safer, cleaner, or more welcoming. This reporting system gives those observations a clear place to go, helping residents document local concerns and follow their progress.</p><p>This demonstration keeps your submissions in your browser. It is a frontend-only experience; no reports are sent to a city department or external service.</p><button className="button button-primary" onClick={() => onNavigate("report")}>Share an issue <Icon name="arrow" size={17} /></button></div></section>
      <section className="about-values"><div><span className="value-icon"><Icon name="user" size={19} /></span><h3>People first</h3><p>Designed around the neighbors who know their communities best.</p></div><div><span className="value-icon"><Icon name="file" size={19} /></span><h3>Clear and simple</h3><p>Make a report and keep its details close at hand.</p></div><div><span className="value-icon"><Icon name="shield" size={19} /></span><h3>Built on trust</h3><p>Your demo reports stay in this browser, under your control.</p></div></section>
    </main>
  );
}
