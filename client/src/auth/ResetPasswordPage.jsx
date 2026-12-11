import { useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export default function ResetPasswordPage({ onBack, token }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  async function submit(event) {
    event.preventDefault(); setError('');
    if (password !== confirm) return setError('Your passwords do not match.');
    setBusy(true);
    try { await apiRequest('/auth/reset-password', { method:'POST', body:JSON.stringify({ token, newPassword:password }) }); setDone(true); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <main className="login-screen auth-v2">
    <section className="login-brand-panel auth-brand-v2"><div className="login-brand"><span className="brand-mark">M</span><strong>MarketPulse</strong></div><div className="login-message"><span className="login-kicker">ACCOUNT SECURITY</span><h1>A fresh start.<br/><em>A safer sign-in.</em></h1><p>Choose a strong password you haven’t used for your MarketPulse account before.</p><div className="auth-feature-stack"><div><span><ShieldCheck size={17}/></span><section><strong>One-time recovery</strong><small>This link can only be used once.</small></section></div></div></div><span className="login-copyright">MARKETPULSE · ACCOUNT SECURITY</span></section>
    <section className="login-form-panel auth-form-v2"><div className="login-form-wrap"><div className="mobile-login-brand"><span className="brand-mark">M</span> MarketPulse</div><button type="button" className="back-to-site" onClick={onBack}><ArrowLeft size={14}/> Back to sign in</button>
      {done ? <div className="auth-confirmation"><span><CheckCircle2 size={27}/></span><span className="form-eyebrow">PASSWORD UPDATED</span><h2>You’re all set</h2><p className="form-subtitle">Your password has been reset. Sign in with your new password. For your security, existing sessions have been signed out.</p><button className="sign-in-button" onClick={onBack}>Go to sign in<ArrowRight size={17}/></button></div> : <><span className="form-eyebrow">CREATE A NEW PASSWORD</span><h2>Choose a new password</h2><p className="form-subtitle">Use at least 12 characters. Your reset link is valid for 15 minutes.</p><form onSubmit={submit} className="auth-form"><label htmlFor="new-password">New password</label><div className="field-wrap"><LockKeyhole size={17}/><input id="new-password" type={show?'text':'password'} autoComplete="new-password" minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} required placeholder="At least 12 characters"/><button type="button" className="password-toggle" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(v=>!v)}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></div><label htmlFor="confirm-new-password">Confirm new password</label><div className="field-wrap"><LockKeyhole size={17}/><input id="confirm-new-password" type={show?'text':'password'} autoComplete="new-password" minLength={12} maxLength={128} value={confirm} onChange={e=>setConfirm(e.target.value)} required placeholder="Enter it again"/></div>{error&&<div className="login-error" role="alert">{error}</div>}<button className="sign-in-button" type="submit" disabled={busy}>{busy?'Updating password…':'Save new password'}<ArrowRight size={17}/></button></form></>}
      <div className="login-security"><ShieldCheck size={15}/> All active sessions will be revoked after reset.</div>
    </div></section>
  </main>;
}
