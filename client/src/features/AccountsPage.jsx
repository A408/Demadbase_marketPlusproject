import { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Search, RefreshCw, Eye, X, Sparkles, LoaderCircle } from 'lucide-react';
import { apiRequest } from '../services/api.js';

const lifecycles = ['Prospect', 'Customer', 'Partner', 'Inactive'];

export default function AccountsPage({ token }) {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const [lifecycle, setLifecycle] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', domain: '', industry: 'Software', location: '', website: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [intelligence, setIntelligence] = useState(null);
  const [intelligenceLoading, setIntelligenceLoading] = useState(false);
  const [intelligenceError, setIntelligenceError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (query.trim()) params.set('q', query.trim());
      if (lifecycle) params.set('lifecycle', lifecycle);
      const result = await apiRequest('/companies?' + params.toString(), { token });
      setItems(result.data || []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [token, query, lifecycle]);

  useEffect(() => { load(); }, [load]);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/companies', { token, method: 'POST', body: JSON.stringify(form) });
      setForm({ name: '', domain: '', industry: 'Software', location: '', website: '' });
      setShowForm(false);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function openDetails(companyId) {
    setIntelligence(null);
    setIntelligenceError('');
    setDetailLoading(true);
    setError('');
    try {
      const result = await apiRequest('/companies/' + companyId, { token });
      setSelected(result.data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDetailLoading(false);
    }
  }


  async function generateIntelligence() {
    if (!selected?.company?._id || intelligenceLoading) return;
    setIntelligenceLoading(true);
    setIntelligenceError('');
    try {
      const result = await apiRequest('/ai/accounts/' + selected.company._id + '/intelligence?periodDays=30', { token });
      setIntelligence(result.data);
    } catch (requestError) {
      setIntelligenceError(requestError.message);
    } finally {
      setIntelligenceLoading(false);
    }
  }

  async function changeLifecycle(nextLifecycle) {
    if (!selected?.company?._id) return;
    setError('');
    try {
      await apiRequest('/companies/' + selected.company._id, {
        token,
        method: 'PATCH',
        body: JSON.stringify({ lifecycle: nextLifecycle })
      });
      await Promise.all([load(), openDetails(selected.company._id)]);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="data-page">
      <div className="page-heading">
        <div><span className="page-kicker">ACCOUNT INTELLIGENCE</span><h2>Companies & accounts</h2><p>Build and manage your target account list.</p></div>
        <button className="primary-action" onClick={() => setShowForm((value) => !value)}><Plus size={16} />Add company</button>
      </div>

      {showForm && (
        <form className="data-form" onSubmit={submit}>
          <div className="form-title">Create company account</div>
          <div className="form-grid">
            <label>Company name<input required minLength="2" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Shree Jewels" /></label>
            <label>Website domain<input value={form.domain} onChange={(event) => setForm({ ...form, domain: event.target.value })} placeholder="example.com" /></label>
            <label>Industry<input value={form.industry} onChange={(event) => setForm({ ...form, industry: event.target.value })} /></label>
            <label>Location<input value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="City, Country" /></label>
            <label>Website<input value={form.website} onChange={(event) => setForm({ ...form, website: event.target.value })} placeholder="https://example.com" /></label>
          </div>
          <div className="form-actions">
            <button type="button" className="secondary-action" onClick={() => setShowForm(false)}>Cancel</button>
            <button className="primary-action" disabled={saving}>{saving ? 'Saving…' : 'Save company'}</button>
          </div>
        </form>
      )}

      <div className="table-toolbar">
        <div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search companies" /></div>
        <select aria-label="Filter by lifecycle" value={lifecycle} onChange={(event) => setLifecycle(event.target.value)}>
          <option value="">All lifecycle stages</option>
          {lifecycles.map((stage) => <option key={stage} value={stage}>{stage}</option>)}
        </select>
        <button className="icon-action" onClick={load} title="Refresh"><RefreshCw size={16} /></button>
        <span className="record-count">{items.length} accounts</span>
      </div>

      {error && <div className="inline-error">{error}</div>}

      {selected && (
        <section className="panel account-detail">
          <div className="panel-title">
            <div><span className="page-kicker">ACCOUNT DETAILS</span><h3>{selected.company.name}</h3><p>{selected.company.domain || selected.company.website || 'No website added'} · {selected.company.location || 'Location not set'}</p></div>
            <button className="icon-action" onClick={() => setSelected(null)} aria-label="Close account details"><X size={18} /></button>
          </div>
          <div className="account-detail-meta">
            <div><small>Industry</small><strong>{selected.company.industry || '—'}</strong></div>
            <div><small>Owner</small><strong>{selected.company.ownerId?.name || '—'}</strong></div>
            <div><small>Contacts</small><strong>{selected.summary?.contacts ?? selected.contacts?.length ?? 0}</strong></div>
            <div><small>Leads</small><strong>{selected.summary?.leads ?? selected.leads?.length ?? 0}</strong></div>
            <label>Lifecycle<select value={selected.company.lifecycle || 'Prospect'} onChange={(event) => changeLifecycle(event.target.value)}>{lifecycles.map((stage) => <option key={stage}>{stage}</option>)}</select></label>
          </div>
          {detailLoading ? <p>Refreshing account details…</p> : (
            <div className="account-related-grid">
              <div><h4>Contacts</h4>{selected.contacts?.length ? selected.contacts.map((contact) => <article className="related-record" key={contact._id}><strong>{contact.firstName} {contact.lastName}</strong><small>{contact.title || 'Contact'} · {contact.email || 'No email'}</small></article>) : <p className="empty-copy">No contacts linked yet.</p>}</div>
              <div><h4>Leads</h4>{selected.leads?.length ? selected.leads.map((lead) => <article className="related-record" key={lead._id}><strong>{lead.status}</strong><small>{lead.contactId ? lead.contactId.firstName + ' ' + lead.contactId.lastName : 'No contact linked'} · {lead.ownerId?.name || 'Unassigned'}</small></article>) : <p className="empty-copy">No leads linked yet.</p>}</div>
            </div>
          )}

          <section className="account-intelligence-panel">
            <div className="account-intelligence-heading"><div><span className="page-kicker">AI ACCOUNT INTELLIGENCE</span><h4>Account brief</h4><p>Evidence-based summary from this account's permitted CRM signals.</p></div><button type="button" className="primary-action" onClick={generateIntelligence} disabled={intelligenceLoading}>{intelligenceLoading ? <LoaderCircle size={15} className="spin"/> : <Sparkles size={15}/>} {intelligenceLoading ? 'Analysing…' : intelligence ? 'Refresh brief' : 'Generate AI brief'}</button></div>
            {intelligenceError && <div className="inline-error" role="alert">{intelligenceError}</div>}
            {intelligence && <div className="account-intelligence-result"><div className="account-intelligence-meta">Based on {intelligence.reportingPeriodDays} days · {intelligence.model}</div><p>{intelligence.insight}</p><small>AI-generated analysis can be incomplete. Verify recommendations against your CRM records.</small></div>}
          </section>
        </section>
      )}

      <div className="data-table-wrap">
        <table className="data-table">
          <thead><tr><th>Company</th><th>Industry</th><th>Location</th><th>Intent</th><th>Lifecycle</th><th>Owner</th><th>Details</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan="7" className="table-empty">Loading accounts…</td></tr> :
              items.length === 0 ? <tr><td colSpan="7" className="table-empty"><Building2 size={22} /><strong>No accounts found</strong><span>Add a company or adjust your search filters.</span></td></tr> :
              items.map((item) => (
                <tr key={item._id}>
                  <td><strong>{item.name}</strong><small>{item.domain || item.website || 'No domain added'}</small></td>
                  <td>{item.industry || '—'}</td>
                  <td>{item.location || '—'}</td>
                  <td><span className={'intent-pill ' + (item.intentBand || 'Low').toLowerCase()}>{item.intentBand || 'Low'} · {item.intentScore || 0}</span></td>
                  <td>{item.lifecycle || 'Prospect'}</td>
                  <td>{item.ownerId?.name || 'You'}</td>
                  <td><button className="secondary-action" onClick={() => openDetails(item._id)}><Eye size={14} />View</button></td>
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>
    </section>
  );
}
