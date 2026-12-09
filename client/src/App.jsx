import { useState } from 'react';
import { Activity, Building2, ChartNoAxesCombined, CircleHelp, LayoutDashboard, ShieldCheck, LogOut, Megaphone, Settings, UserRound, Target, CheckSquare, LoaderCircle, UserCog, Sparkles } from 'lucide-react';
import { useAuth } from './auth/AuthContext.jsx';
import Login from './auth/Login.jsx';
import AccountsPage from './features/AccountsPage.jsx';
import ContactsPage from './features/ContactsPage.jsx';
import LeadsPage from './features/LeadsPage.jsx';
import IntentSignalsPage from './features/IntentSignalsPage.jsx';
import CampaignsPage from './features/CampaignsPage.jsx';
import TasksPage from './features/TasksPage.jsx';
import NotificationBell from './components/NotificationBell.jsx';
import UsersPage from './features/UsersPage.jsx';
import OverviewPage from './features/OverviewPage.jsx';
import AnalyticsPage from './features/AnalyticsPage.jsx';
import AICopilotPage from './features/AICopilotPage.jsx';
import AdminDashboardPage from './features/AdminDashboardPage.jsx';

const navigation = [
  { label:'Admin Dashboard', icon:ShieldCheck, roles:['Admin'] },
  { label:'Overview', icon:LayoutDashboard, roles:['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label:'Accounts', icon:Building2, roles:['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label:'Contacts', icon:UserRound, roles:['Admin','Sales Manager','Sales Representative'] },
  { label:'Leads', icon:Target, roles:['Admin','Sales Manager','Sales Representative'] },
  { label:'Intent Signals', icon:Activity, roles:['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label:'Campaigns', icon:Megaphone, roles:['Admin','Marketing Manager'] },
  { label:'Analytics', icon:ChartNoAxesCombined, roles:['Admin','Sales Manager','Marketing Manager'] },
  { label:'AI Copilot', icon:Sparkles, roles:['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label:'Tasks', icon:CheckSquare, roles:['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
  { label:'Users', icon:UserCog, roles:['Admin'] }
];

function Dashboard(){
 const {user,token,logout}=useAuth();
 const [activePage,setActivePage]=useState(user.role==='Admin'?'Admin Dashboard':'Overview');
 const date=new Intl.DateTimeFormat('en-IN',{weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date());
 const initials=user.name.split(' ').map(p=>p[0]).slice(0,2).join('').toUpperCase();
 const items=navigation.filter(item=>item.roles.includes(user.role));
 let content;
 if(activePage==='Admin Dashboard')content=<AdminDashboardPage token={token} onNavigate={setActivePage}/>;
 else if(activePage==='Overview')content=<OverviewPage token={token}/>;
 else if(activePage==='Accounts')content=<AccountsPage token={token}/>;
 else if(activePage==='Contacts')content=<ContactsPage token={token}/>;
 else if(activePage==='Leads')content=<LeadsPage token={token}/>;
 else if(activePage==='Intent Signals')content=<IntentSignalsPage token={token}/>;
 else if(activePage==='Campaigns')content=<CampaignsPage token={token}/>;
 else if(activePage==='Analytics')content=<AnalyticsPage token={token}/>;
 else if(activePage==='AI Copilot')content=<AICopilotPage token={token}/>;
 else if(activePage==='Users')content=<UsersPage token={token} currentUserId={user.id}/>;
 else content=<TasksPage token={token}/>;
 return <div className="app-shell"><aside className="sidebar"><div className="brand-mark">M</div><div className="brand-name">MarketPulse<span>REVENUE INTELLIGENCE</span></div><div className="workspace-label">WORKSPACE</div><nav>{items.map(({label,icon:Icon})=><button type="button" className={activePage===label?'nav-link active':'nav-link'} onClick={()=>setActivePage(label)} key={label}><Icon size={18}/>{label}</button>)}</nav><div className="sidebar-bottom"><a className="nav-link" href="#"><Settings size={18}/>Settings</a><a className="nav-link" href="#"><CircleHelp size={18}/>Help center</a></div></aside>
 <main className="main-area"><header className="topbar"><div><span className="eyebrow">{date.toUpperCase()}</span><h1>{['Overview','Admin Dashboard'].includes(activePage)?'Good morning, '+user.name.split(' ')[0]:activePage}</h1></div><div className="topbar-actions"><NotificationBell token={token}/><div className="user-chip"><div className="avatar">{initials}</div><div>{user.name}<small>{user.role}</small></div></div><button className="logout-button" onClick={logout} title="Sign out"><LogOut size={17}/></button></div></header>{content}<footer>MarketPulse <span>Built for smarter B2B growth.</span></footer></main></div>;
}

export default function App(){const {user,loading}=useAuth();if(loading)return <div className="auth-loading"><LoaderCircle className="spin" size={25}/>Checking your session…</div>;return user?<Dashboard/>:<Login/>;}
