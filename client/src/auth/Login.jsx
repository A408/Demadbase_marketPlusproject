import { useState } from 'react';
import { Activity, ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { useAuth } from './AuthContext.jsx';

export default function Login({ onBack, onRequestAccess, requiredRole = 'non-admin' }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try { await login(email, password, requiredRole); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <main className="login-screen">
    <section className="login-brand-panel"><div className="login-brand"><span className="brand-mark">M</span><strong>MarketPulse</strong></div><div className="login-message"><span className="login-kicker">B2B REVENUE INTELLIGENCE</span><h1>See the signals.<br/><em>Move with clarity.</em></h1><p>Bring account intelligence, sales activity and marketing performance into one focused workspace.</p><div className="login-visual"><div className="visual-line"/><div className="visual-node node-one"/><div className="visual-node node-two"/><div className="visual-node node-three"/><div className="visual-center"><Activity size={27}/></div></div></div><span className="login-copyright">MARKETPULSE · SALES & MARKETING INTELLIGENCE</span></section>
    <section className="login-form-panel"><div className="login-form-wrap"><div className="mobile-login-brand">MarketPulse</div>{onBack && <button type="button" className="back-to-site" onClick={onBack}><ArrowLeft size={14}/> Back to website</button>}<span className="form-eyebrow">{requiredRole === 'Admin' ? 'RESTRICTED ADMIN ACCESS' : 'WELCOME BACK'}</span><h2>{requiredRole === 'Admin' ? 'Administrator sign in' : 'Sign in to your workspace'}</h2><p className="form-subtitle">{requiredRole === 'Admin' ? 'Use an authorised administrator account to manage MarketPulse.' : 'Enter your work credentials to continue.'}</p><form onSubmit={handleSubmit}><label htmlFor="email">Work email</label><div className="field-wrap"><Mail size={17}/><input id="email" type="email" autoComplete="username" placeholder="you@company.com" value={email} onChange={e=>setEmail(e.target.value)} required/></div><label htmlFor="password">Password</label><div className="field-wrap"><LockKeyhole size={17}/><input id="password" type={showPassword?'text':'password'} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={e=>setPassword(e.target.value)} required/><button type="button" className="password-toggle" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>{error&&<div className="login-error" role="alert">{error}</div>}<button className="sign-in-button" type="submit" disabled={busy}>{busy?'Signing in…':'Sign in'}<ArrowRight size={17}/></button></form><div className="login-security"> <LockKeyhole size={14}/> Your session is protected with encrypted authentication.</div><small className="login-help">{requiredRole === 'Admin' ? 'Admin access is restricted to authorised administrators.' : <>Need access? <button type="button" className="login-inline-link" onClick={onRequestAccess}>Request a team account</button>.</>}</small></div></section>
  </main>;
}
