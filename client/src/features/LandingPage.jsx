import { useState } from 'react';
import { ArrowRight, Activity, Building2, ChartNoAxesCombined, Crosshair, Layers3, ShieldCheck, Target, Users, Zap, Play, Pause, TrendingUp, MousePointer2 } from 'lucide-react';

const capabilities = [
  { icon: Building2, title: 'Account intelligence', text: 'Keep company context, ownership and relationship history in one dependable view.' },
  { icon: Target, title: 'Lead prioritisation', text: 'Bring lead stages and intent signals together so teams can focus on the right next action.' },
  { icon: Activity, title: 'Intent signals', text: 'Review meaningful engagement activity and identify accounts showing buying interest.' },
  { icon: ChartNoAxesCombined, title: 'Performance analytics', text: 'Understand pipeline activity and campaign outcomes using records in your workspace.' },
  { icon: Users, title: 'Team visibility', text: 'Give sales and marketing teams role-appropriate access to shared account context.' },
  { icon: Zap, title: 'AI-assisted workflow', text: 'Use the AI Copilot as an assistant for exploring sales and marketing information.' }
];

const tourSteps = [
  { label: 'Account overview', title: 'See every account in context', copy: 'Bring ownership, account status and recent activity into one clear view.', metric: '128', metricLabel: 'Accounts tracked', bars: [34, 48, 40, 66, 52, 78, 60, 88, 72, 96, 78, 100] },
  { label: 'Lead pipeline', title: 'Focus on the right opportunities', copy: 'Review lead stages and identify where your team should take action next.', metric: '42', metricLabel: 'Qualified leads', bars: [26, 38, 34, 52, 47, 68, 56, 76, 68, 88, 78, 96] },
  { label: 'Performance', title: 'Understand what moves forward', copy: 'Explore activity trends and campaign outcomes using your workspace data.', metric: '76%', metricLabel: 'Engagement rate*', bars: [22, 34, 30, 45, 42, 59, 54, 70, 65, 82, 78, 94] }
];

function ProductTour() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const active = tourSteps[step];
  return <section className="public-tour" id="tour" aria-label="Interactive product tour">
    <div className="tour-copy">
      <span className="public-eyebrow"><span/> A LOOK INSIDE MARKETPULSE</span>
      <h2>See the work.<br/><em>Not just the promise.</em></h2>
      <p>Take a quick look at how the workspace brings account context, lead activity and performance into one connected flow.</p>
      <div className="tour-controls">
        <button className="tour-play" onClick={() => setPlaying(value => !value)} aria-pressed={playing}>
          {playing ? <Pause size={15}/> : <Play size={15}/>} {playing ? 'Pause tour' : 'Play product tour'}
        </button>
        <span>{String(step + 1).padStart(2, '0')} / 03 · {active.label}</span>
      </div>
      <div className="tour-step-tabs" role="group" aria-label="Product tour steps">
        {tourSteps.map((item, index) => <button key={item.label} className={step === index ? 'active' : ''} onClick={() => { setStep(index); setPlaying(false); }} aria-pressed={step === index}><span>0{index + 1}</span>{item.label}</button>)}
      </div>
    </div>
    <div className={`tour-screen ${playing ? 'is-playing' : ''}`}>
      <div className="tour-window-bar"><div><i/><i/><i/></div><span>MARKETPULSE / WORKSPACE</span><span className="tour-window-live">PRODUCT TOUR</span></div>
      <div className="tour-app">
        <aside className="tour-sidebar"><div className="tour-mini-brand">M</div><span className="tour-side-active"><Layers3 size={14}/></span><span><Users size={14}/></span><span><Target size={14}/></span><span><ChartNoAxesCombined size={14}/></span></aside>
        <div className="tour-content">
          <div className="tour-content-head"><div><small>REVENUE WORKSPACE</small><strong>{active.title}</strong></div><span className="tour-date">Last 30 days⌄</span></div>
          <div className="tour-kpis"><div><small>{active.metricLabel}</small><strong>{active.metric}</strong><em><TrendingUp size={11}/> Workspace preview</em></div><div><small>Team activity</small><strong>24</strong><em>Illustrative view</em></div><div><small>Next actions</small><strong>16</strong><em>Across your team</em></div></div>
          <div className="tour-chart-card"><div className="tour-chart-title"><span>Activity overview</span><small>Illustrative data</small></div><div className="tour-chart">{active.bars.map((height, index) => <i key={index} style={{'--bar-height': height + '%', '--bar-index': index}}/>)}</div><div className="tour-chart-labels"><span>WEEK 01</span><span>WEEK 02</span><span>WEEK 03</span><span>WEEK 04</span></div></div>
          <div className="tour-foot"><span><MousePointer2 size={12}/> {active.copy}</span><span>DEMO DATA</span></div>
        </div>
      </div>
      <div className="tour-screen-caption"><span className="tour-caption-dot"/>{active.copy}</div>
    </div>
    <p className="tour-disclaimer">*All figures and records shown are illustrative interface examples, not customer results or live account data.</p>
  </section>;
}

export default function LandingPage({ onSignIn }) {
  return <main className="public-site">
    <header className="public-nav">
      <a className="public-brand" href="#top" aria-label="MarketPulse home"><span className="public-brand-mark">M</span><span>MarketPulse<small>REVENUE INTELLIGENCE</small></span></a>
      <nav aria-label="Main navigation"><a href="#platform">Platform</a><a href="#tour">Product tour</a><a href="#workflow">How it works</a></nav>
      <button className="public-signin" onClick={onSignIn}>Sign in <ArrowRight size={15}/></button>
    </header>
    <section className="public-hero" id="top">
      <div className="public-hero-copy">
        <span className="public-eyebrow"><span/> B2B SALES & MARKETING INTELLIGENCE</span>
        <h1>Know your accounts.<br/><em>Move revenue forward.</em></h1>
        <p>MarketPulse brings account context, lead activity and campaign performance into one workspace — helping your team make clearer, more coordinated decisions.</p>
        <div className="public-hero-actions"><button onClick={onSignIn} className="public-primary">Open your workspace <ArrowRight size={17}/></button><a href="#tour" className="public-text-link">Watch the product tour</a></div>
        <div className="public-trust-note"><ShieldCheck size={16}/> Role-based workspace access for your team</div>
      </div>
      <div className="public-product-card" aria-label="Illustrative MarketPulse workspace preview">
        <div className="preview-top"><div><span className="preview-dot"/> WORKSPACE PREVIEW</div><span>MARKETPULSE</span></div>
        <div className="preview-heading"><div><small>REVENUE WORKSPACE</small><strong>One view of your growth motion</strong></div><span className="preview-icon"><Layers3 size={19}/></span></div>
        <div className="preview-tabs"><span className="selected">Accounts</span><span>Leads</span><span>Signals</span><span>Campaigns</span></div>
        <div className="preview-row preview-row-head"><span>ACCOUNT</span><span>OWNER</span><span>STATUS</span></div>
        <div className="preview-row"><span><i className="company-mark">N</i><b>Northstar Labs</b></span><span>Sales team</span><em className="status-active">Active</em></div>
        <div className="preview-row"><span><i className="company-mark purple">A</i><b>Atlas Systems</b></span><span>Sales team</span><em className="status-review">In review</em></div>
        <div className="preview-row"><span><i className="company-mark green">V</i><b>Vertex Cloud</b></span><span>Marketing</span><em className="status-active">Active</em></div>
        <div className="preview-bottom"><span><Crosshair size={15}/> Connected account workflows</span><span>Illustrative preview</span></div>
      </div>
    </section>
    <ProductTour/>
    <section className="public-proof-strip"><div><strong>One workspace</strong><span>Shared account context</span></div><div><strong>Clear ownership</strong><span>Role-aware collaboration</span></div><div><strong>Useful signals</strong><span>Activity to next action</span></div></section>
    <section className="public-capabilities" id="platform">
      <div className="public-section-intro"><span className="public-eyebrow">THE PLATFORM</span><h2>Less context switching.<br/><em>More connected decisions.</em></h2><p>Bring the essential parts of your B2B revenue workflow together without adding another layer of complexity.</p></div>
      <div className="public-feature-grid">{capabilities.map(({icon:Icon,title,text})=><article className="public-feature" key={title}><span className="public-feature-icon"><Icon size={19}/></span><h3>{title}</h3><p>{text}</p></article>)}</div>
    </section>
    <section className="public-workflow" id="workflow"><div><span className="public-eyebrow">A CLEARER WORKFLOW</span><h2>From account context<br/>to the next best action.</h2><p>Give each team a shared picture of the customer journey, then use the right workspace tools to act on it.</p></div><ol><li><span>01</span><div><strong>Understand</strong><p>Review accounts, contacts and engagement history.</p></div></li><li><span>02</span><div><strong>Prioritise</strong><p>Use lead stages and intent signals to focus attention.</p></div></li><li><span>03</span><div><strong>Coordinate</strong><p>Manage campaigns, tasks and team responsibilities.</p></div></li><li><span>04</span><div><strong>Learn</strong><p>Review analytics and refine your revenue workflow.</p></div></li></ol></section>
    <section className="public-cta"><div><span className="public-eyebrow">YOUR TEAM'S REVENUE WORKSPACE</span><h2>Bring your go-to-market work into focus.</h2><p>Sign in to continue to your MarketPulse workspace.</p></div><button className="public-primary" onClick={onSignIn}>Sign in to MarketPulse <ArrowRight size={17}/></button></section>
    <footer className="public-footer"><a className="public-brand" href="#top"><span className="public-brand-mark">M</span><span>MarketPulse<small>REVENUE INTELLIGENCE</small></span></a><span>Sales & marketing intelligence, in one place.</span><span>© {new Date().getFullYear()} MarketPulse</span></footer>
  </main>;
}
