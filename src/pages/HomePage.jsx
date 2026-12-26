import Icon from "../components/Icon.jsx";

const categories = [
  { icon: "road", title: "Road damage", text: "Potholes, cracked roads, and unsafe sidewalks.", tone: "blue" },
  { icon: "garbage", title: "Waste & garbage", text: "Missed pickups, overflowing bins, and litter.", tone: "orange" },
  { icon: "drop", title: "Water issues", text: "Leaks, flooding, or water supply disruptions.", tone: "cyan" },
  { icon: "sun", title: "Street lighting", text: "Broken streetlights and dark public spaces.", tone: "yellow" },
  { icon: "water", title: "Drainage", text: "Blocked drains and stormier concerns.", tone: "green" },
];

const steps = [
  { number: "01", title: "Spot an issue", text: "Notice something in your neighborhood that needs attention?" },
  { number: "02", title: "Tell us about it", text: "Share the details and location. A photo can help, too." },
  { number: "03", title: "Follow progress", text: "Use your complaint ID to see updates as the issue is addressed." },
];

export default function HomePage({ complaints, stats, loading, onNavigate }) {
  const resolved = stats?.resolved ?? 0;
  const pending = (stats?.pending ?? 0) + (stats?.inProgress ?? 0);

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-content">
            <div className="eyebrow"><span className="eyebrow-dot" /> YOUR CITY. YOUR VOICE.</div>
            <h1>Make Your City<br />Better, <span>Together.</span></h1>
            <p className="hero-description"> See something that needs fixing? Report it here, save it to the database, and track its progress using your complaint ID.</p>
            <div className="hero-actions">
              <button className="button button-primary" onClick={() => onNavigate("report")}>Report an issue <Icon name="arrow" size={17} /></button>
              <button className="button button-quiet" onClick={() => onNavigate("track")}><Icon name="search" size={17} /> Track a complaint</button>
            </div>
            <div className="hero-trust"><span className="trust-icon"><Icon name="shield" size={15} /></span> A simple way to be heard in your community</div>
          </div>
          <div className="hero-art" aria-label="Illustration of a connected, thriving city">
            <div className="art-sun" />
            <div className="art-cloud cloud-one" /><div className="art-cloud cloud-two" />
            <div className="art-hill hill-back" /><div className="art-hill hill-front" />
            <div className="city-building building-left"><div /><div /><div /><div /><div /><div /></div>
            <div className="city-building building-center"><div /><div /><div /><div /><div /><div /><div /><div /></div>
            <div className="city-building building-right"><div /><div /><div /><div /><div /><div /></div>
            <div className="city-house"><span /><span /></div>
            <div className="art-tree tree-left"><i /><b /></div><div className="art-tree tree-right"><i /><b /></div>
            <div className="art-path" />
            <div className="art-badge"><span className="badge-check"><Icon name="check" size={15} /></span><span><strong>Small actions,</strong><small>real change.</small></span></div>
            <div className="art-pin"><Icon name="location" size={20} /></div>
          </div>
        </div>
      </section>

      <section className="stats-section content-width" aria-label="Community reporting statistics">
        <div className="stats-heading"><span>OUR COMMUNITY AT A GLANCE</span><p>Every report brings us a step closer.</p></div>
        <div className="stats-grid">
          <article className="stat-card"><span className="stat-icon stat-blue"><Icon name="file" size={19} /></span><span className="stat-number">{loading ? "..." : stats?.total ?? 0}</span><span className="stat-label">Reports submitted</span></article>
          <article className="stat-card"><span className="stat-icon stat-green"><Icon name="check" size={19} /></span><span className="stat-number">{loading ? "..." : stats?.resolved ?? 0}</span><span className="stat-label">Issues resolved</span></article>
          <article className="stat-card"><span className="stat-icon stat-amber"><Icon name="clock" size={19} /></span><span className="stat-number">{loading ? "..." : pending}</span><span className="stat-label">Being looked into</span></article>
        </div>
      </section>

      <section className="categories-section section-pad content-width" id="categories">
        <div className="section-heading">
          <div><div className="eyebrow">WHAT CAN WE HELP WITH?</div><h2>Everyday issues.<br /><span>Meaningful change.</span></h2></div>
          <p>From a pothole on your street to a broken light around the corner, your report helps the right people take action.</p>
        </div>
        <div className="category-grid">
          {categories.map((item) => <article className="category-card" key={item.title}>
            <div className={`category-icon ${item.tone}`}><Icon name={item.icon} size={22} /></div>
            <h3>{item.title}</h3><p>{item.text}</p>
            <button className="text-link" onClick={() => onNavigate("report", item.title)}>Report this <Icon name="arrow" size={15} /></button>
          </article>)}
        </div>
      </section>

      <section className="how-section">
        <div className="content-width how-inner">
          <div className="how-intro"><div className="eyebrow">A BETTER CITY, IN THREE STEPS</div><h2>It starts with<br /><span>you.</span></h2><p>Good things happen when neighbors and their city work together. We make it easy to get started.</p><button className="button button-primary" onClick={() => onNavigate("report")}>Make your first report <Icon name="arrow" size={17} /></button></div>
          <div className="steps-list">{steps.map((step) => <article className="step-row" key={step.number}><div className="step-number">{step.number}</div><div><h3>{step.title}</h3><p>{step.text}</p></div><Icon name="chevron" size={19} className="step-chevron" /></article>)}</div>
        </div>
      </section>

      <section className="closing-cta content-width"><div className="closing-icon"><Icon name="location" size={24} /></div><div><h2>Your neighborhood is worth it.</h2><p>It only takes a minute to make a difference.</p></div><button className="button button-white" onClick={() => onNavigate("report")}>Share an issue <Icon name="arrow" size={17} /></button></section>
    </>
  );
}
