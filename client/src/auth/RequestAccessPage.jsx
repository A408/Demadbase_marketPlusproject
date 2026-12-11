import { useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound, ShieldCheck, CheckCircle2, Sparkles } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export default function RequestAccessPage({ onBack, onSignIn }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const strength = [form.password.length >= 8, /[A-Z]/.test(form.password) && /[a-z]/.test(form.password), /\d/.test(form.password), /[^A-Za-z0-9]/.test(form.password)].filter(Boolean).length;

  async function submit(event) {
    event.preventDefault();
    setError(''); setSuccess('');
    if (form.password !== form.confirmPassword) return setError('Your passwords do not match.');
    if (strength < 3) return setError('Use at least 8 characters.');
    setBusy(true);
    try {
      const result = await apiRequest('/auth/request-access', { method: 'POST', body: JSON.stringify({ name: form.name, email: form.email, password: form.password }) });
      if (result.data.accessToken && result.data.user) {
        localStorage.setItem('mp_access_token', result.data.accessToken);
        window.location.assign('/login?registered=1');
        return;
      }
      setSuccess(result.data.message);
      setForm({ name: '', email: '', password: '', confirmPassword: '' });
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  return <main className="login-screen auth-v2">
    <section className="login-brand-panel auth-brand-v2">
      <div className="login-brand"><span className="brand-mark">M</span><strong>MarketPulse</strong></div>
      <div className="login-message">
        <span className="login-kicker"><Sparkles size={13}/> TEAM WORKSPACE ACCESS</span>
        <h1>Make your next<br/><em>move count.</em></h1>
        <p>Join your team’s revenue workspace and bring account intelligence, signals and collaboration together.</p>
        <div className="auth-feature-stack">
          <div><span><CheckCircle2 size={17}/></span><section><strong>Simple onboarding</strong><small>Create your account and start using the team workspace right away.</small></section></div>
          <div><span><ShieldCheck size={17}/></span><section><strong>Role protected</strong><small>Team access is activated by an administrator.</small></section></div>
        </div>
      </div>
      <span className="login-copyright">MARKETPULSE · ROLE-BASED ACCESS</span>
    </section>
    <section className="login-form-panel auth-form-v2">
      <div className="login-form-wrap">
        <div className="mobile-login-brand"><span className="brand-mark">M</span> MarketPulse</div>
        <button type="button" className="back-to-site" onClick={onBack}><ArrowLeft size={14}/> Back to website</button>
        <span className="form-eyebrow">CREATE YOUR ACCOUNT</span>
        <h2>Get started with MarketPulse</h2>
        <p className="form-subtitle">Register with your work email and create your password. You will be signed in automatically.</p>
        <form onSubmit={submit} className="auth-form">
          <label htmlFor="request-name">Full name</label>
          <div className="field-wrap"><UserRound size={17}/><input id="request-name" autoComplete="name" minLength={2} maxLength={100} placeholder="Your full name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/></div>
          <label htmlFor="request-email">Work email</label>
          <div className="field-wrap"><Mail size={17}/><input id="request-email" type="email" autoComplete="email" placeholder="you@company.com" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required/></div>
          <label htmlFor="request-password">Create password</label>
          <div className="field-wrap"><LockKeyhole size={17}/><input id="request-password" type={showPassword?'text':'password'} autoComplete="new-password" minLength={8} maxLength={128} placeholder="At least 8 characters" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required/><button type="button" className="password-toggle" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
          <div className="password-strength" aria-label={`Password strength ${strength} of 4`}><div>{[1,2,3,4].map(n=><i key={n} className={strength>=n?'filled':''}/>)}</div><small>{form.password ? (strength>=4?'Strong password':strength>=3?'Good password':'Add more variety') : 'Use at least 8 characters'}</small></div>
          <label htmlFor="request-confirm-password">Confirm password</label>
          <div className="field-wrap"><LockKeyhole size={17}/><input id="request-confirm-password" type={showConfirm?'text':'password'} autoComplete="new-password" minLength={8} maxLength={128} placeholder="Enter your password again" value={form.confirmPassword} onChange={e=>setForm({...form,confirmPassword:e.target.value})} required/><button type="button" className="password-toggle" onClick={()=>setShowConfirm(v=>!v)} aria-label={showConfirm?'Hide confirmation password':'Show confirmation password'}>{showConfirm?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
          {error && <div className="login-error" role="alert">{error}</div>}
          {success && <div className="request-access-success" role="status">{success}</div>}
          <button className="sign-in-button" type="submit" disabled={busy}>{busy?'Creating account…':'Create account'}<ArrowRight size={17}/></button>
        </form>
        <div className="login-security"><ShieldCheck size={15}/> Your account is protected by role-based access.</div>
        <small className="login-help">Already have an account? <button type="button" className="login-inline-link" onClick={onSignIn}>Sign in</button>.</small>
      </div>
    </section>
  </main>;
}
