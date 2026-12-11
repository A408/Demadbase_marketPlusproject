import { useState } from 'react';
import { ArrowLeft, ArrowRight, Mail, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export default function ForgotPasswordPage({ onBack, initialEmail = '' }) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { await apiRequest('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }); setSent(true); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <main className="login-screen auth-v2">
    <section className="login-brand-panel auth-brand-v2"><div className="login-brand"><span className="brand-mark">M</span><strong>MarketPulse</strong></div><div className="login-message"><span className="login-kicker">ACCOUNT RECOVERY</span><h1>Back to your<br/><em>best work.</em></h1><p>We’ll help you securely get back into your workspace.</p><div className="auth-feature-stack"><div><span><ShieldCheck size={17}/></span><section><strong>Secure reset link</strong><small>One-time link with a short expiry window.</small></section></div><div><span><Mail size={17}/></span><section><strong>Private by design</strong><small>We never reveal whether an email has an account.</small></section></div></div></div><span className="login-copyright">MARKETPULSE · ACCOUNT SECURITY</span></section>
    <section className="login-form-panel auth-form-v2"><div className="login-form-wrap"><div className="mobile-login-brand"><span className="brand-mark">M</span> MarketPulse</div><button type="button" className="back-to-site" onClick={onBack}><ArrowLeft size={14}/> Back to sign in</button>
      {!sent ? <><span className="form-eyebrow">FORGOT PASSWORD</span><h2>Reset your password</h2><p className="form-subtitle">Enter the work email connected to your account. We’ll send a secure reset link if an active account exists.</p><form onSubmit={submit} className="auth-form"><label htmlFor="recovery-email">Work email</label><div className="field-wrap"><Mail size={17}/><input id="recovery-email" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={e=>setEmail(e.target.value)} required/></div>{error&&<div className="login-error" role="alert">{error}</div>}<button className="sign-in-button" type="submit" disabled={busy}>{busy?'Sending…':'Send reset link'}<ArrowRight size={17}/></button></form></> : <div className="auth-confirmation"><span><CheckCircle2 size={27}/></span><span className="form-eyebrow">CHECK YOUR INBOX</span><h2>Check your email</h2><p className="form-subtitle">If an active MarketPulse account exists for <strong>{email}</strong>, password reset instructions will arrive shortly. The link expires in 15 minutes.</p><button className="sign-in-button" onClick={onBack}>Return to sign in<ArrowRight size={17}/></button></div>}
      <div className="login-security"><ShieldCheck size={15}/> Reset links are single-use and expire after 15 minutes.</div>
    </div></section>
  </main>;
}
