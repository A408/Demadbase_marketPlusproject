import { useCallback, useEffect, useState } from 'react';
import { Target, Plus, Search, Eye, X } from 'lucide-react';
import { apiRequest } from '../services/api.js';

const stages = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Converted', 'Lost'];
const transitions = {
  New: ['Contacted', 'Lost'],
  Contacted: ['Qualified', 'Lost'],
  Qualified: ['Proposal', 'Lost'],
  Proposal: ['Negotiation', 'Lost'],
  Negotiation: ['Converted', 'Lost'],
  Converted: [],
  Lost: []
};
const emptyForm = { companyId: '', contactId: '', ownerId: '', source: 'Manual', estimatedValue: 0, notes: '' };

export default function LeadsPage({ token }) {
  const [leads, setLeads] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (query.trim()) params.set('q', query.trim());
      if (statusFilter) params.set('status', statusFilter);
      const [leadResult, companyResult, assigneeResult] = await Promise.all([
        apiRequest('/leads?' + params.toString(), { token }),
        apiRequest('/companies?limit=100', { token }),
        apiRequest('/leads/assignees', { token })
      ]);
      setLeads(leadResult.data || []);
      setCompanies(companyResult.data || []);
      setAssignees(assigneeResult.data || []);
      setForm((current) => ({
        ...current,
        companyId: current.companyId || companyResult.data?.[0]?._id || '',
        ownerId: current.ownerId || assigneeResult.data?.[0]?._id || ''
      }));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [token, query, statusFilter]);

  useEffect(() => { load(); }, [load]);

  async function loadContacts(companyId) {
    if (!companyId) { setContacts([]); return; }
    try {
      const result = await apiRequest('/contacts?companyId=' + encodeURIComponent(companyId) + '&limit=100', { token });
      setContacts(result.data || []);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function chooseCompany(companyId) {
    setForm((current) => ({ ...current, companyId, contactId: '' }));
    await loadContacts(companyId);
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = { ...form, estimatedValue: Number(form.estimatedValue) };
      if (!payload.contactId) delete payload.contactId;
      await apiRequest('/leads', { token, method: 'POST', body: JSON.stringify(payload) });
      setForm((current) => ({ ...current, contactId: '', estimatedValue: 0, notes: '' }));
      setContacts([]);
      setShowForm(false);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function viewLead(leadId) {
    setError('');
    try {
      const result = await apiRequest('/leads/' + leadId, { token });
      setSelected(result.data);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function changeStatus(lead, status) {
    let lostReason;
    if (status === 'Lost') {
      lostReason = window.prompt('Why was this lead lost?');
      if (!lostReason?.trim()) return;
    }
    setError('');
    try {
      await apiRequest('/leads/' + lead._id + '/status', {
        token,
        method: 'PATCH',
        body: JSON.stringify({ status, ...(status === 'Lost' ? { lostReason } : {}) })
      });
      await load();
      if (selected?._id === lead._id) await viewLead(lead._id);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function changeOwner(lead, ownerId) {
    setError('');
    try {
      await apiRequest('/leads/' + lead._id, { token, method: 'PATCH', body: JSON.stringify({ ownerId }) });
      await load();
      if (selected?._id === lead._id) await viewLead(lead._id);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="data-page">
      <div className="page-heading">
        <div><span className="page-kicker">SALES PIPELINE</span><h2>Leads</h2><p>Track opportunities from first contact through conversion.</p></div>
        <button className="primary-action" onClick={() => { setShowForm((value) => !value); setContacts([]); }}><Plus size={16} />Create lead</button>
      </div>

      {showForm && (
        <form className="data-form" onSubmit={submit}>
          <div className="form-title">Create a sales lead</div>
          <div className="form-grid">
            <label>Company<select required value={form.companyId} onChange={(event) => chooseCompany(event.target.value)}><option value="">Select company</option>{companies.map((company) => <option value={company._id} key={company._id}>{company.name}</option>)}</select></label>
            <label>Contact<select value={form.contactId} onChange={(event) => setForm({ ...form, contactId: event.target.value })}><option value="">No contact linked</option>{contacts.map((contact) => <option value={contact._id} key={contact._id}>{contact.firstName} {contact.lastName}</option>)}</select></label>
            <label>Lead owner<select required value={form.ownerId} onChange={(event) => setForm({ ...form, ownerId: event.target.value })}><option value="">Select owner</option>{assignees.map((assignee) => <option value={assignee._id} key={assignee._id}>{assignee.name} · {assignee.role}</option>)}</select></label>
            <label>Source<select value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })}>{['Website', 'Referral', 'Event', 'Outbound', 'Manual', 'Other'].map((source) => <option key={source}>{source}</option>)}</select></label>
            <label>Estimated value (INR)<input type="number" min="0" value={form.estimatedValue} onChange={(event) => setForm({ ...form, estimatedValue: event.target.value })} /></label>
            <label>Notes<input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Initial context or next step" /></label>
          </div>
          <div className="form-actions"><button type="button" className="secondary-action" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-action" disabled={saving || !companies.length || !assignees.length}>{saving ? 'Saving…' : 'Save lead'}</button></div>
        </form>
      )}

      {error && <div className="inline-error">{error}</div>}

      {selected && (
        <section className="panel account-detail">
          <div className="panel-title">
            <div><span className="page-kicker">LEAD DETAILS</span><h3>{selected.companyId?.name || 'Lead'}</h3><p>{selected.contactId ? selected.contactId.firstName + ' ' + selected.contactId.lastName : 'No contact linked'} · {selected.source}</p></div>
            <button className="icon-action" onClick={() => setSelected(null)} aria-label="Close lead details"><X size={18} /></button>
          </div>
          <div className="account-detail-meta">
            <div><small>Stage</small><strong>{selected.status}</strong></div>
            <div><small>Estimated value</small><strong>{Number(selected.estimatedValue || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}</strong></div>
            <div><small>Owner</small><strong>{selected.ownerId?.name || '—'}</strong></div>
            <div><small>Lost reason</small><strong>{selected.lostReason || '—'}</strong></div>
          </div>
          <p className="lead-notes">{selected.notes || 'No notes recorded.'}</p>
          <div className="account-related-grid"><div><h4>Stage history</h4>{selected.statusHistory?.length ? selected.statusHistory.map((entry, index) => <article className="related-record" key={index}><strong>{entry.status}</strong><small>{entry.changedBy?.name || 'Workspace user'} · {new Date(entry.changedAt).toLocaleString('en-IN')}</small></article>) : <p className="empty-copy">No stage changes recorded.</p>}</div></div>
        </section>
      )}

      <div className="table-toolbar">
        <div className="search-field"><Search size={16} /><input aria-label="Search leads" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search company, contact or notes" /></div>
        <select aria-label="Filter leads by stage" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All stages</option>{stages.map((stage) => <option key={stage}>{stage}</option>)}</select>
        <span className="record-count">{leads.length} leads</span>
      </div>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead><tr><th>Company</th><th>Contact</th><th>Stage</th><th>Est. value</th><th>Owner</th><th>Update stage</th><th>Details</th></tr></thead>
          <tbody>
            {leads.length === 0 ? <tr><td colSpan="7" className="table-empty"><Target size={22} /><strong>No leads found</strong><span>Create a lead from one of your accounts or adjust your filters.</span></td></tr> :
              leads.map((lead) => (
                <tr key={lead._id}>
                  <td><strong>{lead.companyId?.name || '—'}</strong><small>{lead.source}</small></td>
                  <td>{lead.contactId ? lead.contactId.firstName + ' ' + lead.contactId.lastName : '—'}</td>
                  <td><span className="stage-pill">{lead.status}</span></td>
                  <td>{Number(lead.estimatedValue || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}</td>
                  <td><select className="stage-select" aria-label={'Owner for ' + (lead.companyId?.name || 'lead')} value={lead.ownerId?._id || ''} onChange={(event) => changeOwner(lead, event.target.value)}>{assignees.map((assignee) => <option key={assignee._id} value={assignee._id}>{assignee.name}</option>)}</select></td>
                  <td><select className="stage-select" value={lead.status} onChange={(event) => changeStatus(lead, event.target.value)}>{[lead.status, ...(transitions[lead.status] || [])].map((stage) => <option key={stage}>{stage}</option>)}</select></td>
                  <td><button className="secondary-action" onClick={() => viewLead(lead._id)}><Eye size={14} />View</button></td>
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>
    </section>
  );
}
