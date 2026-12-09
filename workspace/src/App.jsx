import { useEffect,useState } from 'react';
import { Activity, Building2, ChartNoAxesCombined, CircleHelp, LayoutDashboard, LogOut, Megaphone, Settings, UserRound, Target, CheckSquare, LoaderCircle, UserCog } from 'lucide-react';
import { useAuth } from './auth/AuthContext.jsx';
import Login from './auth/Login.jsx';
import { apiRequest } from './lib/api.js';
import AccountsPage from './pages/AccountsPage.jsx';
import ContactsPage from './pages/ContactsPage.jsx';
import LeadsPage from './pages/LeadsPage.jsx';
import IntentSignalsPage from './pages/IntentSignalsPage.jsx';
import CampaignsPage from './pages/CampaignsPage.jsx';
import TasksPage from './pages/TasksPage.jsx';
import NotificationBell from './components/NotificationBell.jsx';
import UsersPage from './pages/UsersPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';

const navigation = [
  { label:'Overview', icon:LayoutDashboard, roles:['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label:'Accounts', icon:Building2, roles:['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label:'Contacts', icon:UserRound, roles:['Admin','Sales Manager','Sales Representative'] },
  { label:'Leads', icon:Target, roles:['Admin','Sales Manager','Sales Representative'] },
  { label:'Intent Signals', icon:Activity, roles:['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label:'Campaigns', icon:Megaphone, roles:['Admin','Marketing Manager'] },
  { label:'Analytics', icon:ChartNoAxesCombined, roles:['Admin','Sales Manager','Marketing Manager'] },
  { label:'Tasks', icon:CheckSquare, roles:['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label:'Users', icon:UserCog, roles:['Admin'] }
];

function OverviewPage({token}){
 const [metrics,setMetrics]=useState(null);
 useState;
 useEffect(()=>{apiRequest('/analytics/overview',{token}).then(result=>setMetrics(result.data)).catch(()=>{});},[token]);
 return <>
  <section className="welcome"><div><span className="pill">OVERVIEW</span><h2>Your revenue intelligence, in one place.</h2><p>Understand account activity, prioritize buying intent, and keep every opportunity moving.</p></div><div className="welcome-orbit"><div className="orbit-ring ring-one"/><div className="orbit-ring ring-two"/><div className="orbit-core"><Activity size={28}/></div></div></section>
  <section className="section-heading"><div><h3>Performance snapshot</h3><p>Live workspace metrics will appear as analytics modules are connected.</p></div><span className="period">Last 30 days</span></section>
  <section className="metric-grid">{[['Target accounts',metrics?.totalAccounts??'—','Companies tracked'],['Active leads',metrics?.activeLeads??'—','Across your pipeline'],['High-intent accounts',metrics?.highIntentAccounts??'—','Score 70 and above'],['Campaigns running',metrics?.activeCampaigns??'—','Active marketing']].map(([name,value,note])=><article className="metric-card" key={name}><span>{name}</span><strong>{value}</strong><small>{note}</small></article>)}</section>
  <section className="bottom-grid"><article className="panel"><div className="panel-title"><div><h3>Account activity</h3><p>Recent signals from your target accounts</p></div><span className="coming">COMING SOON</span></div><div className="empty-state"><div className="empty-icon"><Activity size={22}/></div><strong>Activity insights are being connected</strong><span>Website tracking and intent scoring are scheduled for the next implementation phases.</span></div></article><article className="panel"><div className="panel-title"><div><h3>Implementation progress</h3><p>MarketPulse delivery milestones</p></div></div><ul className="steps"><li><span className="step-done">✓</span><div><strong>Architecture and authentication</strong><small>Implemented and merged</small></div></li><li><span className="step-current">2</span><div><strong>CRM accounts, contacts and leads</strong><small>Connected to the API</small></div></li><li><span>3</span><div><strong>Website tracking and intent</strong><small>Next implementation phase</small></div></li></ul></article></section>
 </>;
}

function PlaceholderPage({title,description}) {
 return <section className="data-page"><div className="page-heading"><div><span className="page-kicker">MARKETPULSE MODULE</span><h2>{title}</h2><p>{description}</p></div></div><div className="module-placeholder"><Activity size={25}/><strong>This module is scheduled for implementation.</strong><span>The architecture and API contract are documented. The working screens will be added in the next delivery phases.</span></div></section>;
}

function Dashboard(){
 const {user,token,logout}=useAuth();
 const [activePage,setActivePage]=useState('Overview');
 const date=new Intl.DateTimeFormat('en-IN',{weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date());
 const initials=user.name.split(' ').map(p=>p[0]).slice(0,2).join('').toUpperCase();
 const items=navigation.filter(item=>item.roles.includes(user.role));
 let content;
 if(activePage==='Overview')content=<OverviewPage token={token}/>;
 else if(activePage==='Accounts')content=<AccountsPage token={token}/>;
 else if(activePage==='Contacts')content=<ContactsPage token={token}/>;
 else if(activePage==='Leads')content=<LeadsPage token={token}/>;
 else if(activePage==='Intent Signals')content=<IntentSignalsPage token={token}/>;
 else if(activePage==='Campaigns')content=<CampaignsPage token={token}/>;
 else if(activePage==='Analytics')content=<AnalyticsPage token={token} role={user.role}/>;
 else if(activePage==='Users')content=<UsersPage token={token} currentUserId={user.id}/>;
 else content=<TasksPage token={token}/>;
 return <div className="app-shell"><aside className="sidebar"><div className="brand-mark">M</div><div className="brand-name">MarketPulse<span>REVENUE INTELLIGENCE</span></div><div className="workspace-label">WORKSPACE</div><nav>{items.map(({label,icon:Icon})=><button type="button" className={activePage===label?'nav-link active':'nav-link'} onClick={()=>setActivePage(label)} key={label}><Icon size={18}/>{label}</button>)}</nav><div className="sidebar-bottom"><a className="nav-link" href="#"><Settings size={18}/>Settings</a><a className="nav-link" href="#"><CircleHelp size={18}/>Help center</a></div></aside>
 <main className="main-area"><header className="topbar"><div><span className="eyebrow">{date.toUpperCase()}</span><h1>{activePage==='Overview'?'Good morning, '+user.name.split(' ')[0]:activePage}</h1></div><div className="topbar-actions"><NotificationBell token={token}/><div className="user-chip"><div className="avatar">{initials}</div><div>{user.name}<small>{user.role}</small></div></div><button className="logout-button" onClick={logout} title="Sign out"><LogOut size={17}/></button></div></header>{content}<footer>MarketPulse <span>Built for smarter B2B growth.</span></footer></main></div>;
}

export default function App(){const {user,loading}=useAuth();if(loading)return <div className="auth-loading"><LoaderCircle className="spin" size={25}/>Checking your session…</div>;return user?<Dashboard/>:<Login/>;}
