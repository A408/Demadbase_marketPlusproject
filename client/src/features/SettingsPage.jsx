import { useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, LockKeyhole } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export default function SettingsPage({ token, user, onPasswordChanged }) {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [visible, setVisible] = useState({ current: false, next: false, confirm: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const strength = [form.newPassword.length >= 12, /[A-Z]/.test(form.newPassword) && /[a-z]/.test(form.newPassword), /\d/.test(form.newPassword), /[^A-Za-z0-9]/.test(form.newPassword)].filter(Boolean).length;

  async function submit(event) {
    event.preventDefault(); setError(''); setSuccess('');
    if (form.newPassword !== form.confirmPassword) return setError('The new password and confirmation do not match.');
    if (form.currentPassword === form.newPassword) return setError('Choose a new password that is different from your current password.');
    if (strength < 3) return setError('Use at least 12 characters and include a mix of letters, numbers or symbols.');
    setBusy(true);
    try {
      const result = await apiRequest('/auth/password', { token, method: 'PATCH', body: JSON.stringify({ currentPassword: form.currentPassword, newPassword: form.newPassword }) });
      setSuccess(result.data.message + ' Redirecting to sign in…');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      await onPasswordChanged();
      window.location.assign(user.role === 'Admin' ? '/admin' : '/login');
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  const passwordField = (key, label, autoComplete, placeholder) => <label>{label}<div className="settings-password-input"><input type={visible[key]?'text':'password'} autoComplete={autoComplete} minLength={key==='current'?8:12} maxLength={128} value={form[key==='current'?'currentPassword':key==='next'?'newPassword':'confirmPassword']} onChange={event => setForm({ ...form, [key==='current'?'currentPassword':key==='next'?'newPassword':'confirmPassword']: event.target.value })} placeholder={placeholder} required/><button type="button" aria-label={visible[key]?'Hide password':'Show password'} onClick={()=>setVisible(v=>({...v,[key]:!v}))}>{visible[key]?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>;

  return (
    <section className="data-page">
      <div className="page-heading"><div><span className="page-kicker">ACCOUNT SECURITY</span><h2>Settings</h2><p>Manage your MarketPulse sign-in security.</p></div></div>
      <div className="settings-security-card">
        <div className="settings-security-heading"><span><KeyRound size={18}/></span><div><strong>Change password</strong><p>Update the password for {user.email}. All active sessions will be signed out.</p></div></div>
        <div className="ai-assurance"><ShieldCheck size={16}/><span>Available to administrators and team members. Your current password is required.</span></div>
        <form className="settings-password-form" onSubmit={submit}>
          {passwordField('current','Current password','current-password','Enter current password')}
          {passwordField('next','New password','new-password','At least 12 characters')}
          <div className="password-strength" aria-label={`Password strength ${strength} of 4`}><div>{[1,2,3,4].map(n=><i key={n} className={strength>=n?'filled':''}/>)}</div><small>{form.newPassword ? (strength>=4?'Strong password':strength>=3?'Good password':'Add more variety') : 'Use a mix of letters, numbers and symbols'}</small></div>
          {passwordField('confirm','Confirm new password','new-password','Enter new password again')}
          {error && <div className="inline-error" role="alert">{error}</div>}
          {success && <div className="request-access-success" role="status">{success}</div>}
          <button className="primary-action" disabled={busy}>{busy ? 'Updating password…' : 'Update password'}</button>
        </form>
      </div>
    </section>
  );
}
