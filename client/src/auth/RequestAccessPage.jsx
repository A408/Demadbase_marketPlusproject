import { useState } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export default function RequestAccessPage({ onBack }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const result = await apiRequest('/auth/request-access', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      setSuccess(result.data.message);
      setForm({ name: '', email: '', password: '' });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-screen">
      <section className="login-brand-panel">
        <div className="login-brand"><span className="brand-mark">M</span><strong>MarketPulse</strong></div>
        <div className="login-message">
          <span className="login-kicker">TEAM WORKSPACE ACCESS</span>
          <h1>Start with the<br/><em>right access.</em></h1>
          <p>Request a team account to work with accounts, leads, intent signals and shared tasks. An administrator reviews and activates each request.</p>
        </div>
        <span className="login-copyright">MARKETPULSE · ROLE-BASED ACCESS</span>
      </section>
      <section className="login-form-panel">
        <div className="login-form-wrap">
          <button type="button" className="back-to-site" onClick={onBack}><ArrowLeft size={14}/> Back to website</button>
          <span className="form-eyebrow">REQUEST TEAM ACCESS</span>
          <h2>Create a team access request</h2>
          <p className="form-subtitle">Your account will remain inactive until an administrator approves it.</p>
          <form onSubmit={submit}>
            <label htmlFor="request-name">Full name</label>
            <div className="field-wrap"><UserRound size={17}/><input id="request-name" autoComplete="name" minLength={2} maxLength={100} placeholder="Your full name" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} required/></div>
            <label htmlFor="request-email">Work email</label>
            <div className="field-wrap"><Mail size={17}/><input id="request-email" type="email" autoComplete="email" placeholder="you@company.com" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} required/></div>
            <label htmlFor="request-password">Create password</label>
            <div className="field-wrap"><LockKeyhole size={17}/><input id="request-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} placeholder="At least 12 characters" value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} required/></div>
            {error && <div className="login-error" role="alert">{error}</div>}
            {success && <div className="request-access-success" role="status">{success}</div>}
            <button className="sign-in-button" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit access request'}<ArrowRight size={17}/></button>
          </form>
          <small className="login-help">Already have an active account? <a href="/login">Sign in to the team portal</a>.</small>
        </div>
      </section>
    </main>
  );
}
