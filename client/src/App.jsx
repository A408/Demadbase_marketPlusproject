import { useEffect, useState } from 'react';
import { Activity, Building2, ChartNoAxesCombined, CircleHelp, LayoutDashboard, ShieldCheck, LogOut, Megaphone, Settings, UserRound, Target, CheckSquare, LoaderCircle, UserCog, Sparkles, Zap } from 'lucide-react';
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
import LandingPage from './features/LandingPage.jsx';
import SettingsPage from './features/SettingsPage.jsx';
import AdminDashboardPage from './features/AdminDashboardPage.jsx';
import AutomationPage from './features/AutomationPage.jsx';
import RequestAccessPage from './auth/RequestAccessPage.jsx';
import ForgotPasswordPage from './auth/ForgotPasswordPage.jsx';
import ResetPasswordPage from './auth/ResetPasswordPage.jsx';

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
  { label:'Automations', icon:Zap, roles:['Admin','Sales Manager','Sales Representative','Marketing Manager'] },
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
 else if(activePage==='Automations')content=<AutomationPage token={token} user={user}/>;
 else if(activePage==='Users')content=<UsersPage token={token} currentUserId={user.id}/>;
 else if(activePage==='Settings')content=<SettingsPage token={token} user={user} onPasswordChanged={logout}/>;
 else content=<TasksPage token={token}/>;
 return <div className="app-shell"><aside className="sidebar"><div className="brand-mark">M</div><div className="brand-name">MarketPulse<span>REVENUE INTELLIGENCE</span></div><div className="workspace-label">WORKSPACE</div><nav>{items.map(({label,icon:Icon})=><button type="button" className={activePage===label?'nav-link active':'nav-link'} onClick={()=>setActivePage(label)} key={label}><Icon size={18}/>{label}</button>)}</nav><div className="sidebar-bottom"><button type="button" className="nav-link settings-nav-button" onClick={()=>setActivePage('Settings')}><Settings size={18}/>Settings</button><a className="nav-link" href="#"><CircleHelp size={18}/>Help center</a></div></aside>
 <main className="main-area"><header className="topbar"><div><span className="eyebrow">{date.toUpperCase()}</span><h1>{['Overview','Admin Dashboard'].includes(activePage)?'Good morning, '+user.name.split(' ')[0]:activePage}</h1></div><div className="topbar-actions"><NotificationBell token={token}/><div className="user-chip"><div className="avatar">{initials}</div><div>{user.name}<small>{user.role}</small></div></div><button className="logout-button" onClick={logout} title="Sign out"><LogOut size={17}/></button></div></header>{content}<footer>MarketPulse <span>Built for smarter B2B growth.</span></footer></main></div>;
}

function PortalAccessNotice({ onBack, onSignOut }) {
 return <main className="portal-denied"><div className="portal-denied-card"><span className="portal-denied-mark">M</span><p className="eyebrow">MARKETPULSE ACCESS CONTROL</p><h1>This account belongs in a different portal.</h1><p>For security, administrator and team workspaces use separate sign-in routes. Sign out and open the correct portal.</p><div><button onClick={onBack}>Open correct portal</button><button className="portal-secondary" onClick={onSignOut}>Sign out</button></div></div></main>;
}

export default function App(){
 const {user,loading,logout}=useAuth();
 const [pathname,setPathname]=useState(window.location.pathname);
 useEffect(()=>{
  const handlePopState=()=>setPathname(window.location.pathname);
  window.addEventListener('popstate',handlePopState);
  return ()=>window.removeEventListener('popstate',handlePopState);
 },[]);
 const navigate=(path)=>{window.history.pushState({},'',path);setPathname(window.location.pathname);window.scrollTo?.(0,0);};
 useEffect(()=>{
  if(!user)return;
  const canonicalPath=user.role==='Admin'?'/admin':'/worker';
  if(pathname==='/' || (pathname==='/login' && user.role!=='Admin')){
   window.history.replaceState({},'',canonicalPath);
   setPathname(canonicalPath);
  }
 },[user,pathname]);
 const openForgot=(email='')=>navigate(`/forgot-password${email?`?email=${encodeURIComponent(email)}`:''}`);
 if(loading)return <div className="auth-loading"><LoaderCircle className="spin" size={25}/>Checking your session…</div>;
 const adminPath=pathname.replace(/\/$/,'')==='/admin';
 if(user && (pathname==='/' || (pathname==='/login' && user.role!=='Admin')))return <div className="auth-loading"><LoaderCircle className="spin" size={25}/>Opening your workspace…</div>;
 if(user){
  const isAdmin=user.role==='Admin';
  const workerPath=pathname.replace(/\/$/,'')==='/worker';
  if(adminPath!==isAdmin || (workerPath && isAdmin))return <PortalAccessNotice onBack={()=>navigate(isAdmin?'/admin':'/worker')} onSignOut={async()=>{await logout();navigate('/');}}/>;
  return <Dashboard/>;
 }
 if(adminPath)return <Login requiredRole="Admin" onLoginSuccess={signedInUser=>navigate(signedInUser.role==='Admin'?'/admin':'/worker')} onBack={()=>navigate('/')} onForgotPassword={openForgot}/>;
 if(pathname.replace(/\/$/,'')==='/register')return <RequestAccessPage onBack={()=>navigate('/')} onSignIn={()=>navigate('/login')}/>;
 if(pathname.replace(/\/$/,'')==='/forgot-password')return <ForgotPasswordPage onBack={()=>navigate('/login')} initialEmail={new URLSearchParams(window.location.search).get('email')||''}/>;
 if(pathname.replace(/\/$/,'')==='/reset-password')return <ResetPasswordPage onBack={()=>navigate('/login')} token={new URLSearchParams(window.location.search).get('token')||''}/>;
 if(['/login','/worker'].includes(pathname.replace(/\/$/,'')))return <Login requiredRole="non-admin" onLoginSuccess={()=>navigate('/worker')} onBack={()=>navigate('/')} onRequestAccess={()=>navigate('/register')} onForgotPassword={openForgot}/>;
 return <LandingPage onSignIn={()=>navigate('/worker')} onAdminSignIn={()=>navigate('/admin')}/>;
}
