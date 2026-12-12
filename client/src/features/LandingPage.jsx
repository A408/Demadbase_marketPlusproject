import { useEffect, useState } from 'react';
import { ArrowRight, Activity, Building2, ChartNoAxesCombined, Crosshair, Layers3, ShieldCheck, Target, Users, Zap, Play, Pause, TrendingUp, MousePointer2, LockKeyhole, UserRound, Menu, X } from 'lucide-react';
import './landing-page.css';
import { apiRequest } from '../services/api.js';

const capabilities = [
  { icon: Building2, title: 'Account intelligence', text: 'Keep company context, ownership and relationship history in one dependable view.' },
  { icon: Target, title: 'Lead prioritisation', text: 'Bring lead stages and intent signals together so teams can focus on the right next action.' },
  { icon: Activity, title: 'Intent signals', text: 'Review meaningful engagement activity and identify accounts showing buying interest.' },
  { icon: ChartNoAxesCombined, title: 'Performance analytics', text: 'Understand pipeline activity and campaign outcomes using records in your workspace.' },
  { icon: Users, title: 'Team visibility', text: 'Give sales and marketing teams role-appropriate access to shared account context.' },
  { icon: Zap, title: 'AI-assisted workflow', text: 'Use the AI Copilot as an assistant for exploring sales and marketing information.' }
];

const tourSteps = [
  { label: 'Accounts', title: 'See every account in context', copy: 'Bring ownership, account status and recent activity into one clear view.', metric: '128', metricLabel: 'Accounts tracked', bars: [34, 48, 40, 66, 52, 78, 60, 88, 72, 96, 78, 100] },
  { label: 'Lead pipeline', title: 'Focus on the right opportunities', copy: 'Review lead stages and identify where your team should take action next.', metric: '42', metricLabel: 'Qualified leads', bars: [26, 38, 34, 52, 47, 68, 56, 76, 68, 88, 78, 96] },
  { label: 'Performance', title: 'Understand what moves forward', copy: 'Explore activity trends and campaign outcomes using your workspace data.', metric: '76%', metricLabel: 'Engagement rate*', bars: [22, 34, 30, 45, 42, 59, 54, 70, 65, 82, 78, 94] },
  { label: 'Sign in', title: 'Start with the right access', copy: 'Team members use the team portal. Administrators use the restricted admin portal.', metric: 'Secure', metricLabel: 'Role-based sign in', bars: [22, 34, 30, 45, 42, 59, 54, 70, 65, 82, 78, 94] }
];

function ProductTour() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const active = tourSteps[step];

  // The play control advances the chapters; cleanup prevents timers surviving unmounts.
  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      setStep(current => (current + 1) % tourSteps.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [playing]);

  return <section className="public-tour" id="tour" aria-label="Interactive product tour">
    <div className="tour-copy">
      <span className="public-eyebrow"><span/> A LOOK INSIDE MARKETPULSE</span>
      <h2>See the work.<br/><em>Not just the promise.</em></h2>
      <p>Move through a short product tour to see how account context, lead activity and performance fit together.</p>
      <div className="tour-controls">
        <button className="tour-play" onClick={() => setPlaying(value => !value)} aria-pressed={playing}>
          {playing ? <Pause size={15}/> : <Play size={15}/>} {playing ? 'Pause tour' : 'Play product tour'}
        </button>
        <span>{String(step + 1).padStart(2, '0')} / 04 · {active.label}</span>
      </div>
      <div className="tour-step-tabs" role="group" aria-label="Product tour chapters">
        {tourSteps.map((item, index) => <button key={item.label} className={step === index ? 'active' : ''} onClick={() => { setStep(index); setPlaying(false); }} aria-pressed={step === index}><span>0{index + 1}</span>{item.label}</button>)}
      </div>
    </div>
    <div className={`tour-screen ${playing ? 'is-playing' : ''}`} aria-live="polite">
      <div className="tour-window-bar"><div><i/><i/><i/></div><span>MARKETPULSE / WORKSPACE</span><span className="tour-window-live">PRODUCT TOUR</span></div>
      {active.label === 'Sign in' ? <div className="tour-login-screen">
        <div className="tour-login-browser"><span>● ● ●</span><strong>marketpulse-client.vercel.app/login</strong><small>SECURE TEAM PORTAL</small></div>
        <div className="tour-login-card"><div className="tour-login-brand"><span>M</span><b>MarketPulse</b></div><small>WELCOME BACK</small><h3>Sign in to your workspace</h3><label>WORK EMAIL / USER ID</label><div className="tour-login-field">team.demo@example.test</div><label>PASSWORD</label><div className="tour-login-field">•••••••••••• <span>DEMO</span></div><div className="tour-login-submit">Sign in <ArrowRight size={12}/></div><p>Sample credentials only · not a live account</p></div>
        <div className="tour-login-admin-note"><ShieldCheck size={13}/> Admins sign in separately at <b>/admin</b></div>
      </div> : <div className="tour-app">
        <aside className="tour-sidebar" aria-hidden="true"><div className="tour-mini-brand">M</div><span className="tour-side-active"><Layers3 size={14}/></span><span><Users size={14}/></span><span><Target size={14}/></span><span><ChartNoAxesCombined size={14}/></span></aside>
        <div className="tour-content">
          <div className="tour-content-head"><div><small>REVENUE WORKSPACE</small><strong>{active.title}</strong></div><span className="tour-date">Last 30 days⌄</span></div>
          <div className="tour-kpis"><div><small>{active.metricLabel}</small><strong>{active.metric}</strong><em><TrendingUp size={11}/> Workspace preview</em></div><div><small>Team activity</small><strong>24</strong><em>Illustrative view</em></div><div><small>Next actions</small><strong>16</strong><em>Across your team</em></div></div>
          <div className="tour-chart-card"><div className="tour-chart-title"><span>Activity overview</span><small>Illustrative data</small></div><div className="tour-chart">{active.bars.map((height, index) => <i key={index} style={{'--bar-height': height + '%', '--bar-index': index}}/>)}</div><div className="tour-chart-labels"><span>WEEK 01</span><span>WEEK 02</span><span>WEEK 03</span><span>WEEK 04</span></div></div>
          <div className="tour-foot"><span><MousePointer2 size={12}/> {active.copy}</span><span>DEMO DATA</span></div>
        </div>
      </div>}
      <div className="tour-screen-caption"><span className="tour-caption-dot"/>{active.copy}</div>
    </div>
    <p className="tour-disclaimer">*All figures and records shown are illustrative interface examples, not customer results or live account data.</p>
  </section>;
}


function AccessWalkthrough() {
  return <section className="access-walkthrough" id="access">
    <div className="access-intro">
      <span className="public-eyebrow"><span/> TWO SECURE ENTRY POINTS</span>
      <h2>One product.<br/><em>The right door for every role.</em></h2>
      <p>Team members and administrators use separate sign-in pages. Your role determines which workspace you can access.</p>
    </div>
    <div className="access-cards">
      <article className="access-card">
        <div className="access-card-top"><span className="access-icon"><Users size={18}/></span><span className="access-tag">TEAM WORKSPACE</span></div>
        <h3>Team member sign in</h3>
        <p>For workers and sales or marketing team members.</p>
        <code>marketpulse-client.vercel.app/login</code>
        <div className="access-demo-fields"><span>ACCOUNT TYPE</span><strong>Worker / team member</strong><span>ACCOUNT SETUP</span><strong>Register with email and password. Start immediately.</strong></div>
        <a href="/register" className="access-link">Create worker account <ArrowRight size={14}/></a>
        <a href="/login" className="access-link">Open team sign in <ArrowRight size={14}/></a>
      </article>
      <article className="access-card access-card-admin">
        <div className="access-card-top"><span className="access-icon"><ShieldCheck size={18}/></span><span className="access-tag">RESTRICTED ACCESS</span></div>
        <h3>Administrator sign in</h3>
        <p>For authorised administrators managing users and settings.</p>
        <code>marketpulse-client.vercel.app/admin</code>
        <div className="access-demo-fields"><span>ACCOUNT TYPE</span><strong>Authorised administrator</strong><span>ACCOUNT SETUP</span><strong>Provisioned by the project owner.</strong></div>
        <a href="/admin" className="access-link">Open admin portal <ArrowRight size={14}/></a>
      </article>
    </div>
    <p className="access-security-note"><ShieldCheck size={14}/> Demo fields are visual examples only. Use your own issued credentials; admin access is checked against your account role.</p>
  </section>;
}


function LandingRegistration() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  async function submit(event) {
    event.preventDefault();
    setError(''); setSuccess('');
    if (form.password.length < 8) return setError('Your password must contain at least 8 characters.');
    if (form.password !== form.confirmPassword) return setError('Your passwords do not match.');
    setBusy(true);
    try {
      const result = await apiRequest('/auth/request-access', { method: 'POST', body: JSON.stringify({ name: form.name, email: form.email, password: form.password }) });
      if (result.data.accessToken) {
        localStorage.setItem('mp_access_token', result.data.accessToken);
        window.location.assign('/');
        return;
      }
      setSuccess(result.data.message);
      setForm({ name: '', email: '', password: '', confirmPassword: '' });
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  return <section className="landing-register" id="register">
    <div className="landing-register-copy">
      <span className="public-eyebrow"><span/> GET STARTED WITH MARKETPULSE</span>
      <h2>Your team’s next move<br/><em>starts right here.</em></h2>
      <p>Create a worker account with your email and password. Your account opens with the standard team-member role.</p>
      <div className="landing-register-points"><span><ShieldCheck size={16}/> Role-based access</span><span><LockKeyhole size={16}/> Password protected</span><span><Users size={16}/> Built for sales and marketing teams</span></div>
    </div>
    <form className="landing-register-card" onSubmit={submit}>
      <div className="landing-register-heading"><span className="landing-register-icon"><UserRound size={18}/></span><div><h3>Create your account</h3><p>Create your secure worker account.</p></div></div>
      <label htmlFor="landing-name">Full name</label>
      <input id="landing-name" autoComplete="name" minLength={2} maxLength={100} placeholder="Your full name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/>
      <label htmlFor="landing-email">Work email</label>
      <input id="landing-email" type="email" autoComplete="email" placeholder="you@company.com" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required/>
      <label htmlFor="landing-password">Password</label>
      <div className="landing-password-wrap"><input id="landing-password" type={showPassword?'text':'password'} autoComplete="new-password" minLength={8} maxLength={128} placeholder="At least 8 characters" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required/><button type="button" onClick={()=>setShowPassword(v=>!v)}>{showPassword?'Hide':'Show'}</button></div>
      <label htmlFor="landing-confirm-password">Confirm password</label>
      <input id="landing-confirm-password" type={showPassword?'text':'password'} autoComplete="new-password" minLength={8} maxLength={128} placeholder="Enter password again" value={form.confirmPassword} onChange={e=>setForm({...form,confirmPassword:e.target.value})} required/>
      {error && <div className="landing-register-error" role="alert">{error}</div>}
      {success && <div className="landing-register-success" role="status">{success}</div>}
      <button className="landing-register-submit" type="submit" disabled={busy}>{busy?'Creating account…':'Create account'} <ArrowRight size={16}/></button>
      <small>Already have an account? <a href="/login">Sign in</a>. Admin accounts are created by the project owner.</small>
    </form>
  </section>;
}

export default function LandingPage({ onSignIn, onAdminSignIn = () => { window.location.assign('/admin'); } }) {
  const headlineOptions = ['the full picture.', 'the right signal.', 'the next move.'];
  const [headlineIndex, setHeadlineIndex] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(() => {
      setHeadlineIndex(current => (current + 1) % headlineOptions.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const root = document.querySelector('.public-site');
    if (!root || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const targets = root.querySelectorAll(
      '.public-hero-copy, .public-product-card, .public-proof-strip > div, .tour-copy, .tour-screen, .public-section-intro, .public-feature, .workflow-intro, .public-workflow li, .access-card, .landing-register-copy, .landing-register-card, .public-cta, .public-faq-list details'
    );
    if (!('IntersectionObserver' in window)) return undefined;
    root.classList.add('mp-motion-ready');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('mp-is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -36px 0px' });
    targets.forEach((element, index) => {
      element.classList.add('mp-reveal');
      element.style.setProperty('--mp-reveal-delay', `${Math.min(index % 4, 3) * 85}ms`);
      observer.observe(element);
    });
    return () => {
      observer.disconnect();
      root.classList.remove('mp-motion-ready');
      targets.forEach((element) => {
        element.classList.remove('mp-reveal', 'mp-is-visible');
        element.style.removeProperty('--mp-reveal-delay');
      });
    };
  }, []);

  return <main className="public-site">
    <header className="public-nav">
      <a className="public-brand" href="#top" aria-label="MarketPulse home" onClick={() => setMobileMenuOpen(false)}><span className="public-brand-mark">M</span><span>MarketPulse<small>REVENUE INTELLIGENCE</small></span></a>
      <button className="public-mobile-menu-toggle" type="button" aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={mobileMenuOpen} aria-controls="marketpulse-main-navigation" onClick={() => setMobileMenuOpen(open => !open)}>{mobileMenuOpen ? <X size={21}/> : <Menu size={21}/>}</button>
      <nav id="marketpulse-main-navigation" className={mobileMenuOpen ? 'is-open' : ''} aria-label="Main navigation">
        <a href="#platform" onClick={() => setMobileMenuOpen(false)}>Platform</a>
        <a href="#tour" onClick={() => setMobileMenuOpen(false)}>Product tour</a>
        <a href="#workflow" onClick={() => setMobileMenuOpen(false)}>How it works</a>
        <a href="#insights" onClick={() => setMobileMenuOpen(false)}>Resources</a>
      </nav>
      <div className="public-nav-actions">
        <a className="public-admin-link" href="#register" onClick={() => setMobileMenuOpen(false)}>Create account</a>
        <button className="public-signin" onClick={() => { setMobileMenuOpen(false); onSignIn(); }}>Team sign in <ArrowRight size={15}/></button>
        <button className="public-admin-link" onClick={() => { setMobileMenuOpen(false); onAdminSignIn(); }}>Admin</button>
      </div>
    </header>
    <section className="public-hero" id="top">
      <div className="public-hero-copy">
        <span className="public-eyebrow"><span/> THE REVENUE WORKSPACE FOR AMBITIOUS TEAMS</span>
        <h1>Good decisions<br/>start with <em key={headlineIndex} className="hero-rotating-word" aria-live="off">{headlineOptions[headlineIndex]}</em></h1>
        <p>MarketPulse is a B2B sales and marketing intelligence platform that connects account management, lead prioritisation, buying-intent signals, campaign activity and revenue analytics. Give every team a clearer view of what matters and the next action to take.</p>
        <div className="public-hero-actions"><a href="#register" className="public-primary">Create your account <ArrowRight size={17}/></a><button onClick={onSignIn} className="public-text-link">Already a member? Sign in <span>↗</span></button></div>
        <div className="public-trust-note"><ShieldCheck size={16}/> One workspace. Clear ownership. Role-based access.</div>
      </div>
      <div className="public-product-card" aria-label="Illustrative MarketPulse workspace preview">
        <div className="preview-top"><div><span className="preview-dot"/> PRODUCT PREVIEW</div><span>MP / 01</span></div>
        <div className="preview-heading"><div><small>YOUR REVENUE OVERVIEW</small><strong>Accounts worth a closer look</strong></div><span className="preview-icon"><Layers3 size={19}/></span></div>
        <div className="preview-tabs"><span className="selected">Accounts</span><span>Leads</span><span>Signals</span><span>Campaigns</span></div>
        <div className="preview-row preview-row-head"><span>ACCOUNT</span><span>OWNER</span><span>STATUS</span></div>
        <div className="preview-row"><span><i className="company-mark">N</i><b>Northstar Labs</b></span><span>Sales team</span><em className="status-active">Active</em></div>
        <div className="preview-row"><span><i className="company-mark purple">A</i><b>Atlas Systems</b></span><span>Sales team</span><em className="status-review">In review</em></div>
        <div className="preview-row"><span><i className="company-mark green">V</i><b>Vertex Cloud</b></span><span>Marketing</span><em className="status-active">Active</em></div>
        <div className="preview-bottom"><span><Crosshair size={15}/> Account activity, in context</span><span>DEMO VIEW</span></div>
      </div>
    </section>
    <div className="public-proof-strip" aria-label="Platform principles"><div><strong>01 / Context</strong><span>Shared account history</span></div><div><strong>02 / Focus</strong><span>Prioritised next steps</span></div><div><strong>03 / Momentum</strong><span>Connected team activity</span></div></div>
    <ProductTour/>
    <section className="public-capabilities" id="platform">
      <div className="public-section-intro"><span className="public-eyebrow">THE PLATFORM / WHAT'S INSIDE</span><h2>Everything connected.<br/><em>Nothing buried.</em></h2><p>Manage B2B accounts and contacts, qualify leads, monitor buying-intent signals, coordinate campaigns and tasks, and review performance analytics from one connected workspace.</p></div>
      <div className="public-feature-grid">{capabilities.map(({icon:Icon,title,text}, index)=><article className="public-feature" key={title}><span className="feature-index">0{index + 1}</span><span className="public-feature-icon"><Icon size={19}/></span><h3>{title}</h3><p>{text}</p></article>)}</div>
    </section>
    <section className="public-workflow" id="workflow"><div className="workflow-intro"><span className="public-eyebrow">A CLEARER WORKFLOW / FOUR STEPS</span><h2>From scattered signals<br/>to <em>confident action.</em></h2><p>Connect customer and account context with practical sales operations: identify opportunities, assign follow-ups, coordinate marketing activity and learn from your pipeline data.</p></div><ol><li><span>01</span><div><strong>Understand</strong><p>Review accounts, contacts and engagement history.</p></div></li><li><span>02</span><div><strong>Prioritise</strong><p>Use lead stages and intent signals to focus attention.</p></div></li><li><span>03</span><div><strong>Coordinate</strong><p>Manage campaigns, tasks and team responsibilities.</p></div></li><li><span>04</span><div><strong>Learn</strong><p>Review analytics and refine your revenue workflow.</p></div></li></ol></section>
    <section className="public-resources" id="insights">
      <div className="resources-heading">
        <div><span className="public-eyebrow"><span/> MARKETPULSE / RESOURCES</span><h2>Learn the workflow.<br/><em>Make better moves.</em></h2></div>
        <p>Practical guides, walkthrough videos and a look at the wider CRM ecosystem for teams building a more connected revenue process.</p>
      </div>
      <div className="resource-compare-intro">
        <span className="public-eyebrow">UNDERSTAND THE DIFFERENCE</span>
        <h3>What does MarketPulse capture, manage and help you act on?</h3>
        <p>Use this guide to understand the information that moves through a revenue workspace, then compare the product focus with established CRM platforms.</p>
      </div>
      <div className="resource-workflow-grid">
        <article><span>01 / CAPTURE</span><h4>Bring customer information together</h4><p><b>Accounts:</b> company context, account status, ownership and recent activity.</p><p><b>Leads & contacts:</b> prospect details and the people connected to each opportunity.</p><p><b>Campaigns:</b> campaign records and the activity associated with them.</p></article>
        <article><span>02 / EDIT & ORGANISE</span><h4>Keep records useful and up to date</h4><p>Teams can work with account, lead, contact, campaign and activity records in their workspace, update relevant details and keep ownership and status clear.</p><p>Role-based access separates team work from restricted administrator functions.</p></article>
        <article><span>03 / TRACK</span><h4>See what is happening next</h4><p>Review lead stages, tasks, recent activity, campaign progress and workspace analytics to understand where attention is needed.</p></article>
        <article><span>04 / ASSIST</span><h4>Use AI as a supporting copilot</h4><p>Ask the AI Copilot to help explore and understand sales and marketing information. Treat suggestions as assistance; review records and confirm any action yourself.</p></article>
      </div>
      <div className="resource-compare-table-wrap">
        <div className="resource-compare-title"><div><span className="public-eyebrow">PLATFORM COMPARISON</span><h3>Different platforms. Different strengths.</h3></div><p>A high-level product-positioning guide, not a feature-by-feature guarantee. Capabilities vary by plan, configuration and integrations.</p></div>
        <table className="resource-compare-table">
          <thead><tr><th>Area</th><th>MarketPulse</th><th>Salesforce</th><th>HubSpot</th><th>Zoho CRM</th></tr></thead>
          <tbody>
            <tr><th>Primary focus</th><td>B2B revenue workspace for account, lead, campaign and team activity visibility.</td><td>Broad sales CRM and sales automation ecosystem.</td><td>CRM platform connecting marketing, sales, service and customer tools.</td><td>Customisable CRM for sales processes and customer relationship management.</td></tr>
            <tr><th>Customer records</th><td>Accounts, leads and contacts in a shared workspace.</td><td>Leads, accounts, contacts and opportunities.</td><td>Contacts, companies, deals and related CRM objects.</td><td>Leads, contacts, accounts and deals.</td></tr>
            <tr><th>Workflow & activity</th><td>Campaigns, tasks, activities and team ownership visibility.</td><td>Sales workflows, activity management and configurable automation.</td><td>Sales pipelines, task management and workflow tools.</td><td>Sales processes, task management and workflow automation.</td></tr>
            <tr><th>Insights</th><td>Workspace analytics and AI-assisted information exploration.</td><td>Sales reporting, dashboards and broader analytics options.</td><td>Reporting and analytics across connected customer activity.</td><td>Reports, dashboards and analytics.</td></tr>
            <tr><th>Best understood as</th><td>A focused workspace for connected B2B revenue operations.</td><td>A broad, highly extensible CRM platform.</td><td>An integrated customer platform spanning go-to-market teams.</td><td>A configurable CRM with a wide range of sales capabilities.</td></tr>
          </tbody>
        </table>
        <p className="resource-compare-footnote">MarketPulse descriptions reflect the current project scope. Competitor descriptions are summaries of their official product information; this page does not claim identical feature depth, integrations, automation or pricing.</p>
        <div className="resource-compare-sources"><a href="https://www.salesforce.com/in/sales/cloud/" target="_blank" rel="noreferrer">Salesforce official overview <ArrowRight size={13}/></a><a href="https://www.hubspot.com/products/crm" target="_blank" rel="noreferrer">HubSpot CRM overview <ArrowRight size={13}/></a><a href="https://www.zoho.com/crm/" target="_blank" rel="noreferrer">Zoho CRM overview <ArrowRight size={13}/></a></div>
      </div>
      <div className="resources-video-grid">
        <article className="resource-video-card">
          <div className="resource-video-frame"><iframe src="https://www.youtube-nocookie.com/embed/HkStTuVWmdk" title="What is lead management and how does it work? Salesforce Explained" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen/></div>
          <div className="resource-video-copy"><span>VIDEO GUIDE / LEAD MANAGEMENT</span><h3>From new lead to qualified opportunity</h3><p>Learn the core stages of capturing, tracking, qualifying and nurturing leads. Third-party educational video by Salesforce.</p><a href="https://www.youtube.com/watch?v=HkStTuVWmdk" target="_blank" rel="noreferrer">Watch on YouTube <ArrowRight size={14}/></a></div>
        </article>
        <article className="resource-video-card">
          <div className="resource-video-frame"><iframe src="https://www.youtube-nocookie.com/embed/RGhfH6K9jYM" title="Manage Leads in Sales Cloud - Salesforce Support" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen/></div>
          <div className="resource-video-copy"><span>PRODUCT WALKTHROUGH / CRM</span><h3>See lead records and conversion in practice</h3><p>A vendor walkthrough showing lead records, adding a lead and lead conversion in Sales Cloud.</p><a href="https://www.youtube.com/watch?v=RGhfH6K9jYM" target="_blank" rel="noreferrer">Watch on YouTube <ArrowRight size={14}/></a></div>
        </article>
      </div>
      <div className="resources-lower-grid">
        <div className="resource-articles">
          <div className="resource-subheading"><span className="public-eyebrow">THE MARKETPULSE FIELD NOTES</span><h3>Ideas worth putting to work.</h3></div>
          <article className="resource-article"><span>01 / ACCOUNT INTELLIGENCE · 5 MIN READ</span><h4>Why account context should come before outreach</h4><p>Before a team sends another message, it should know who owns the account, what has happened recently and which relationships already exist. Shared context makes every follow-up more relevant.</p><details><summary>Read the key takeaways</summary><ul><li>Keep ownership and company details easy to find.</li><li>Review contact history before starting a new conversation.</li><li>Record the next action so the whole team can follow progress.</li></ul></details></article>
          <article className="resource-article"><span>02 / LEAD PRIORITISATION · 4 MIN READ</span><h4>Turn lead activity into a clear next step</h4><p>A useful pipeline is more than a list of names. Teams need consistent stages, clear qualification notes and follow-up ownership to move opportunities forward.</p><details><summary>Read the key takeaways</summary><ul><li>Use shared definitions for each lead stage.</li><li>Prioritise using available engagement and intent signals.</li><li>Assign a specific owner and a practical next step.</li></ul></details></article>
          <article className="resource-article"><span>03 / REVENUE OPERATIONS · 6 MIN READ</span><h4>Bring sales and marketing activity into one rhythm</h4><p>When campaigns, tasks and account updates are disconnected, teams lose the story behind results. A shared operating rhythm helps people coordinate and learn from the same activity.</p><details><summary>Read the key takeaways</summary><ul><li>Agree on the account and lead information both teams need.</li><li>Coordinate campaign activity with sales follow-ups.</li><li>Review outcomes regularly and improve the process.</li></ul></details></article>
        </div>
        <aside className="related-platforms">
          <span className="public-eyebrow">EXPLORE THE CRM LANDSCAPE</span><h3>Compare ideas from familiar platforms.</h3><p>These established products offer useful reference points for CRM, sales and marketing workflows. Explore their official sites when evaluating tools for your team.</p>
          <a href="https://www.salesforce.com/sales/" target="_blank" rel="noreferrer"><span><b>Salesforce</b><small>Sales Cloud and account management</small></span><ArrowRight size={16}/></a>
          <a href="https://www.hubspot.com/products/crm" target="_blank" rel="noreferrer"><span><b>HubSpot</b><small>CRM, sales pipeline and marketing</small></span><ArrowRight size={16}/></a>
          <a href="https://www.zoho.com/crm/" target="_blank" rel="noreferrer"><span><b>Zoho CRM</b><small>Customer relationship management</small></span><ArrowRight size={16}/></a>
          <p className="related-note">MarketPulse is presented as its own B2B revenue workspace. This is a learning list, not a verified feature or pricing comparison.</p>
        </aside>
      </div>
    </section>
    <AccessWalkthrough/><LandingRegistration/>
    <section className="public-cta"><div><span className="public-eyebrow">MARKETPULSE / YOUR TEAM'S WORKSPACE</span><h2>Make the next move<br/><em>with the full picture.</em></h2><p>Sign in to continue to your MarketPulse workspace.</p></div><button className="public-primary" onClick={onSignIn}>Sign in to MarketPulse <ArrowRight size={17}/></button></section>
    <section className="public-faq" id="faq">
      <div className="public-section-intro"><span className="public-eyebrow">MARKETPULSE / COMMON QUESTIONS</span><h2>Clear answers.<br/><em>Confident decisions.</em></h2><p>Learn how the MarketPulse B2B revenue intelligence workspace supports everyday sales and marketing operations.</p></div>
      <div className="public-faq-list">
        <details><summary>What is MarketPulse?</summary><p>MarketPulse is a B2B sales and marketing intelligence platform for managing company accounts, contacts, leads, buying-intent signals, campaigns, tasks and performance analytics in one workspace.</p></details>
        <details><summary>Who can use MarketPulse?</summary><p>Sales representatives, sales managers, marketing managers and authorised administrators can access role-appropriate parts of the platform.</p></details>
        <details><summary>How does MarketPulse help sales teams prioritise leads?</summary><p>Teams can review lead stages alongside available intent and engagement signals, then coordinate follow-up tasks and account activity.</p></details>
        <details><summary>Does MarketPulse include AI assistance?</summary><p>Yes. The AI Copilot helps authorised team members explore business information and ask questions about workspace context. Its answers should be reviewed before business decisions are made.</p></details>
      </div>
    </section>
    <footer className="public-footer"><a className="public-brand" href="#top"><span className="public-brand-mark">M</span><span>MarketPulse<small>REVENUE INTELLIGENCE</small></span></a><span>Sales & marketing intelligence, in one place.</span><span>© {new Date().getFullYear()} MarketPulse</span></footer>
  </main>;
}
