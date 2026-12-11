import { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export default function SettingsPage({ token, user, onPasswordChanged }) {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (form.newPassword !== form.confirmPassword) {
      setError('The new password and confirmation do not match.');
      return;
    }
    if (form.currentPassword === form.newPassword) {
      setError('Choose a new password that is different from your current password.');
      return;
    }
    setBusy(true);
    try {
      const result = await apiRequest('/auth/password', {
        token,
        method: 'PATCH',
        body: JSON.stringify({ currentPassword: form.currentPassword, newPassword: form.newPassword })
      });
      setSuccess(result.data.message + ' Redirecting to sign in…');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      await onPasswordChanged();
      window.location.assign(user.role === 'Admin' ? '/admin' : '/login');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="data-page">
      <div className="page-heading">
        <div><span className="page-kicker">ACCOUNT SECURITY</span><h2>Settings</h2><p>Manage your MarketPulse sign-in security.</p></div>
      </div>
      <div className="settings-security-card">
        <div className="settings-security-heading"><span><KeyRound size={18}/></span><div><strong>Change password</strong><p>Update the password for {user.email}. All active sessions will be signed out.</p></div></div>
        <div className="ai-assurance"><ShieldCheck size={16}/><span>Available to administrators and team members. Your current password is required.</span></div>
        <form className="settings-password-form" onSubmit={submit}>
          <label>Current password<input type="password" autoComplete="current-password" value={form.currentPassword} onChange={event => setForm({ ...form, currentPassword: event.target.value })} required/></label>
          <label>New password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={form.newPassword} onChange={event => setForm({ ...form, newPassword: event.target.value })} required/><small>Use at least 12 characters.</small></label>
          <label>Confirm new password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={form.confirmPassword} onChange={event => setForm({ ...form, confirmPassword: event.target.value })} required/></label>
          {error && <div className="inline-error" role="alert">{error}</div>}
          {success && <div className="request-access-success" role="status">{success}</div>}
          <button className="primary-action" disabled={busy}>{busy ? 'Updating password…' : 'Update password'}</button>
        </form>
      </div>
    </section>
  );
}
