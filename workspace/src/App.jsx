import { Activity, Building2, ChartNoAxesCombined, CircleHelp, LayoutDashboard, Megaphone, Settings, Users } from 'lucide-react';

const navigation = [
  ['Overview', LayoutDashboard], ['Accounts', Building2], ['Contacts & Leads', Users],
  ['Intent Signals', Activity], ['Campaigns', Megaphone], ['Analytics', ChartNoAxesCombined]
];

export default function App() {
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand-mark">M</div><div className="brand-name">MarketPulse<span>REVENUE INTELLIGENCE</span></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav>{navigation.map(([label, Icon], index) => <a className={index === 0 ? 'nav-link active' : 'nav-link'} href="#" key={label}><Icon size={18}/>{label}</a>)}</nav>
      <div className="sidebar-bottom"><a className="nav-link" href="#"><Settings size={18}/>Settings</a><a className="nav-link" href="#"><CircleHelp size={18}/>Help center</a></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div><span className="eyebrow">MONDAY, DECEMBER 9, 2026</span><h1>Good morning</h1></div><div className="user-chip"><div className="avatar">MP</div><div>Workspace Admin<small>Administrator</small></div></div></header>
      <section className="welcome"><div><span className="pill">OVERVIEW</span><h2>Your revenue intelligence, in one place.</h2><p>Understand account activity, prioritize buying intent, and keep every opportunity moving.</p></div><div className="welcome-orbit"><div className="orbit-ring ring-one"/><div className="orbit-ring ring-two"/><div className="orbit-core"><Activity size={28}/></div></div></section>
      <section className="section-heading"><div><h3>Performance snapshot</h3><p>Your workspace metrics will appear here as CRM modules are connected.</p></div><span className="period">Last 30 days</span></section>
      <section className="metric-grid">{[['Target accounts','—','Companies tracked'],['Active leads','—','Across your pipeline'],['High-intent accounts','—','Score 70 and above'],['Campaigns running','—','Active marketing']].map(([name,value,note])=><article className="metric-card" key={name}><span>{name}</span><strong>{value}</strong><small>{note}</small></article>)}</section>
      <section className="bottom-grid"><article className="panel"><div className="panel-title"><div><h3>Account activity</h3><p>Recent signals from your target accounts</p></div><span className="coming">MODULE IN PROGRESS</span></div><div className="empty-state"><div className="empty-icon"><Activity size={22}/></div><strong>Activity insights are being connected</strong><span>Website tracking and intent scoring are part of the upcoming implementation phases.</span></div></article><article className="panel"><div className="panel-title"><div><h3>Next steps</h3><p>Implementation milestones</p></div></div><ul className="steps"><li><span className="step-done">✓</span><div><strong>System architecture</strong><small>Documented and version controlled</small></div></li><li><span className="step-current">2</span><div><strong>Backend foundation</strong><small>API, database and configuration</small></div></li><li><span>3</span><div><strong>Authentication & roles</strong><small>Secure workspace access</small></div></li></ul></article></section>
      <footer>MarketPulse <span>Built for smarter B2B growth.</span></footer>
    </main>
  </div>;
}
