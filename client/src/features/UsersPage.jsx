import { useCallback, useEffect, useState } from 'react';
import { UserCog, Plus, RefreshCw, Search } from 'lucide-react';
import { apiRequest } from '../services/api.js';

const roles = ['Admin', 'Sales Manager', 'Sales Representative', 'Marketing Manager'];

export default function UsersPage({ token, currentUserId }) {
  const [users, setUsers] = useState([]);
  const [managers, setManagers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [form, setForm] = useState({
    name: '', email: '', password: '', role: 'Sales Representative', managerId: ''
  });

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (search.trim()) params.set('q', search.trim());
      if (roleFilter) params.set('role', roleFilter);
      const [userResult, managerResult] = await Promise.all([
        apiRequest('/users?' + params.toString(), { token }),
        apiRequest('/users?role=Sales%20Manager&limit=100', { token })
      ]);
      setUsers(userResult.data || []);
      setManagers((managerResult.data || []).filter((manager) => manager.active));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [token, search, roleFilter]);

  useEffect(() => { load(); }, [load]);

  async function create(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = { ...form };
      if (!payload.managerId) delete payload.managerId;
      await apiRequest('/auth/register', {
        token,
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setForm({ name: '', email: '', password: '', role: 'Sales Representative', managerId: '' });
      setShowForm(false);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function update(user, changes) {
    setError('');
    try {
      await apiRequest('/users/' + user._id, {
        token,
        method: 'PATCH',
        body: JSON.stringify(changes)
      });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function toggle(user) {
    await update(user, { active: !user.active });
  }

  return (
    <section className="data-page">
      <div className="page-heading">
        <div>
          <span className="page-kicker">ADMINISTRATION</span>
          <h2>Users & access</h2>
          <p>Create workspace users, assign sales managers and manage account access.</p>
        </div>
        <button className="primary-action" onClick={() => setShowForm((value) => !value)}>
          <Plus size={16} />Add user
        </button>
      </div>

      {showForm && (
        <form className="data-form" onSubmit={create}>
          <div className="form-title">Create workspace user</div>
          <div className="form-grid">
            <label>Full name<input required minLength="2" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
            <label>Work email<input type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
            <label>Temporary password<input type="password" required minLength="12" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="At least 12 characters" /></label>
            <label>Role<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value, managerId: '' })}>{roles.map((role) => <option key={role}>{role}</option>)}</select></label>
            {form.role === 'Sales Representative' && (
              <label>Reporting manager
                <select value={form.managerId} onChange={(event) => setForm({ ...form, managerId: event.target.value })}>
                  <option value="">No manager assigned</option>
                  {managers.map((manager) => <option key={manager._id} value={manager._id}>{manager.name}</option>)}
                </select>
              </label>
            )}
          </div>
          <div className="form-actions">
            <button type="button" className="secondary-action" onClick={() => setShowForm(false)}>Cancel</button>
            <button className="primary-action" disabled={saving}>{saving ? 'Creating…' : 'Create user'}</button>
          </div>
        </form>
      )}

      {error && <div className="inline-error">{error}</div>}

      <div className="table-toolbar">
        <label className="user-search"><Search size={16} /><input aria-label="Search users" placeholder="Search name or email" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <select aria-label="Filter by role" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
          <option value="">All roles</option>
          {roles.map((role) => <option key={role} value={role}>{role}</option>)}
        </select>
        <button className="icon-action" onClick={load} title="Refresh"><RefreshCw size={16} /></button>
        <span className="record-count">{users.length} users</span>
      </div>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead><tr><th>User</th><th>Role</th><th>Reporting manager</th><th>Status</th><th>Access</th></tr></thead>
          <tbody>
            {users.length === 0 ? (
              <tr><td colSpan="5" className="table-empty"><UserCog size={22} /><strong>No users found</strong><span>Adjust your search or create a workspace user.</span></td></tr>
            ) : users.map((user) => (
              <tr key={user._id}>
                <td><strong>{user.name}</strong><small>{user.email}</small></td>
                <td>
                  <select aria-label={'Role for ' + user.name} value={user.role} disabled={user._id === currentUserId} onChange={(event) => update(user, { role: event.target.value })}>
                    {roles.map((role) => <option key={role} value={role}>{role}</option>)}
                  </select>
                </td>
                <td>
                  {user.role === 'Sales Representative' ? (
                    <select aria-label={'Manager for ' + user.name} value={user.managerId?._id || ''} onChange={(event) => update(user, { managerId: event.target.value || null })}>
                      <option value="">No manager assigned</option>
                      {managers.filter((manager) => manager._id !== user._id).map((manager) => <option key={manager._id} value={manager._id}>{manager.name}</option>)}
                    </select>
                  ) : '—'}
                </td>
                <td><span className={user.active ? 'consent-yes' : 'consent-no'}>{user.active ? 'Active' : 'Inactive'}</span></td>
                <td><button className="secondary-action" disabled={user._id === currentUserId} onClick={() => toggle(user)}>{user.active ? 'Deactivate' : 'Activate'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
