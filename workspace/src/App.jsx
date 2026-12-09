import { Activity, Building2, ChartNoAxesCombined, CircleHelp, LayoutDashboard, LogOut, Megaphone, Settings, Users, CheckSquare, LoaderCircle } from 'lucide-react';
import { useAuth } from './auth/AuthContext.jsx';
import Login from './auth/Login.jsx';

const navigation = [
  { label: 'Overview', icon: LayoutDashboard, roles: ['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label: 'Accounts', icon: Building2, roles: ['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label: 'Contacts & Leads', icon: Users, roles: ['Admin','Sales Manager','Sales Representative'] },
  { label: 'Intent Signals', icon: Activity, roles: ['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label: 'Campaigns', icon: Megaphone, roles: ['Admin','Marketing Manager'] },
  { label: 'Analytics', icon: ChartNoAxesCombined, roles: ['Admin','Sales Manager','Marketing Manager'] },
  { label: 'Tasks', icon: CheckSquare, roles: ['Admin','Sales Manager','Sales Representative','Marketing Manager'] }
];

function Dashboard() {
  const { user, logout } = useAuth();
  const date = new Intl.DateTimeFormat('en-IN', { weekday:'long', month:'long', day:'numeric', year:'numeric' }).format(new Date());
  const initials = user.name.split(' ').map((part) => part[0]).slice(0,2).join('').toUpperCase();
  const items = navigation.filter((item) => item.roles.includes(user.role));

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand-mark">M</div><div className="brand-name">MarketPulse<span>REVENUE INTELLIGENCE</span></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav>{items.map(({label,icon:Icon},index)=><a className={index===0?'nav-link active':'nav-link'} href="#" key={label}><Icon size={18}/>{label}</a>)}</nav>
      <div className="sidebar-bottom"><a className="nav-link" href="#"><Settings size={18}/>Settings</a><a className="nav-link" href="#"><CircleHelp size={18}/>Help center</a></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div><span className="eyebrow">{date.toUpperCase()}</span><h1>Good morning, {user.name.split(' ')[0]}</h1></div><div className="topbar-actions"><div className="user-chip"><div className="avatar">{initials}</div><div>{user.name}<small>{user.role}</small></div></div><button className="logout-button" onClick={logout} title="Sign out"><LogOut size={17}/></button></div></header>
      <section className="welcome"><div><span className="pill">OVERVIEW</span><h2>Your revenue intelligence, in one place.</h2><p>Understand account activity, prioritize buying intent, and keep every opportunity moving.</p></div><div className="welcome-orbit"><div className="orbit-ring ring-one"/><div className="orbit-ring ring-two"/><div className="orbit-core"><Activity size={28}/></div></div></section>
      <section className="section-heading"><div><h3>Performance snapshot</h3><p>Live workspace metrics will appear as CRM modules are connected.</p></div><span className="period">Last 30 days</span></section>
      <section className="metric-grid">{[['Target accounts','—','Companies tracked'],['Active leads','—','Across your pipeline'],['High-intent accounts','—','Score 70 and above'],['Campaigns running','—','Active marketing']].map(([name,value,note])=><article className="metric-card" key={name}><span>{name}</span><strong>{value}</strong><small>{note}</small></article>)}</section>
      <section className="bottom-grid"><article className="panel"><div className="panel-title"><div><h3>Account activity</h3><p>Recent signals from your target accounts</p></div><span className="coming">COMING SOON</span></div><div className="empty-state"><div className="empty-icon"><Activity size={22}/></div><strong>Activity insights are being connected</strong><span>Website tracking and intent scoring are scheduled for the next implementation phases.</span></div></article><article className="panel"><div className="panel-title"><div><h3>Implementation progress</h3><p>MarketPulse delivery milestones</p></div></div><ul className="steps"><li><span className="step-done">✓</span><div><strong>System architecture</strong><small>Documented and version controlled</small></div></li><li><span className="step-current">2</span><div><strong>Backend and authentication</strong><small>API foundation and role-based access</small></div></li><li><span>3</span><div><strong>CRM and account intelligence</strong><small>Companies, contacts and leads</small></div></li></ul></article></section>
      <footer>MarketPulse <span>Built for smarter B2B growth.</span></footer>
    </main>
  </div>;
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="auth-loading"><LoaderCircle className="spin" size={25}/>Checking your session…</div>;
  return user ? <Dashboard/> : <Login/>;
}
