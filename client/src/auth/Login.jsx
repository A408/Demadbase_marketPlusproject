import { useState } from 'react';
import { Activity, ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from './AuthContext.jsx';

export default function Login({ onBack, onRequestAccess, onForgotPassword, requiredRole = 'non-admin' }) {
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

  const admin = requiredRole === 'Admin';
  return <main className="login-screen auth-v2">
    <section className="login-brand-panel auth-brand-v2">
      <div className="login-brand"><span className="brand-mark">M</span><strong>MarketPulse</strong></div>
      <div className="login-message">
        <span className="login-kicker"><Sparkles size={13}/> B2B REVENUE INTELLIGENCE</span>
        <h1>Turn signals<br/><em>into momentum.</em></h1>
        <p>One clear workspace for account intelligence, sales activity and marketing performance.</p>
        <div className="auth-feature-stack">
          <div><span><Activity size={17}/></span><section><strong>See the full picture</strong><small>Account activity and intent signals in one place.</small></section></div>
          <div><span><ShieldCheck size={17}/></span><section><strong>Stay in control</strong><small>Secure, role-based access for every team.</small></section></div>
        </div>
        <div className="login-visual"><div className="visual-line"/><div className="visual-node node-one"/><div className="visual-node node-two"/><div className="visual-node node-three"/><div className="visual-center"><Activity size={27}/></div></div>
      </div>
      <span className="login-copyright">MARKETPULSE · SALES & MARKETING INTELLIGENCE</span>
    </section>
    <section className="login-form-panel auth-form-v2">
      <div className="login-form-wrap">
        <div className="mobile-login-brand"><span className="brand-mark">M</span> MarketPulse</div>
        {onBack && <button type="button" className="back-to-site" onClick={onBack}><ArrowLeft size={14}/> Back to website</button>}
        <span className="form-eyebrow">{admin ? 'RESTRICTED ADMIN ACCESS' : 'YOUR WORKSPACE AWAITS'}</span>
        <h2>{admin ? 'Welcome, administrator' : 'Welcome back'}</h2>
        <p className="form-subtitle">{admin ? 'Sign in with your authorised administrator account.' : 'Sign in to continue to your MarketPulse workspace.'}</p>
        <form onSubmit={handleSubmit} className="auth-form">
          <label htmlFor="email">Work email</label>
          <div className="field-wrap"><Mail size={17}/><input id="email" type="email" autoComplete="username" placeholder="you@company.com" value={email} onChange={e=>setEmail(e.target.value)} required/></div>
          <div className="auth-label-row"><label htmlFor="password">Password</label>{onForgotPassword && <button type="button" className="auth-text-link" onClick={()=>onForgotPassword(email)}>Forgot password?</button>}</div>
          <div className="field-wrap"><LockKeyhole size={17}/><input id="password" type={showPassword?'text':'password'} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={e=>setPassword(e.target.value)} required/><button type="button" className="password-toggle" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
          {error&&<div className="login-error" role="alert">{error}</div>}
          <button className="sign-in-button" type="submit" disabled={busy}>{busy?'Signing in…':'Sign in securely'}<ArrowRight size={17}/></button>
        </form>
        <div className="login-security"><ShieldCheck size={15}/> Protected sign-in · Your credentials stay private.</div>
        <small className="login-help">{admin ? 'Administrator access is restricted to authorised accounts.' : <>New to MarketPulse? <button type="button" className="login-inline-link" onClick={onRequestAccess}>Request team access</button></>}</small>
      </div>
    </section>
  </main>;
}
