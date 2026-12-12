import { useCallback, useEffect, useState } from 'react';
import { Users, Plus, Search, Eye, Pencil, Trash2, X, Copy, Link2, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../services/api.js';

const emptyForm = { companyId: '', firstName: '', lastName: '', title: '', email: '', phone: '', consent: false, source: 'Manual' };
function normalizeHost(value) {
  const raw = String(value || '').trim().toLowerCase();
  let host = raw;
  try {
    if (raw.includes('://')) host = new URL(raw).hostname;
  } catch {
    return raw;
  }
  if (host.startsWith('www.')) host = host.slice(4);
  if (host.endsWith('.')) host = host.slice(0, -1);
  return host;
}

export default function ContactsPage({ token }) {
  const [contacts, setContacts] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [trackingSiteUrl, setTrackingSiteUrl] = useState('');
  const [trackingToken, setTrackingToken] = useState('');
  const [trackingNotice, setTrackingNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (query.trim()) params.set('q', query.trim());
      const [contactResult, companyResult] = await Promise.all([
        apiRequest('/contacts?' + params.toString(), { token }),
        apiRequest('/companies?limit=100', { token })
      ]);
      setContacts(contactResult.data || []);
      setCompanies(companyResult.data || []);
      setForm((current) => current.companyId || !companyResult.data?.[0]
        ? current
        : { ...current, companyId: companyResult.data[0]._id });
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [token, query]);

  useEffect(() => { load(); }, [load]);

  function resetForm() {
    setEditing(null);
    setForm({ ...emptyForm, companyId: companies[0]?._id || '' });
    setShowForm(false);
  }

  function startCreate() {
    setEditing(null);
    setForm({ ...emptyForm, companyId: companies[0]?._id || '' });
    setShowForm(true);
  }

  function startEdit(contact) {
    setEditing(contact);
    setForm({
      companyId: contact.companyId?._id || '',
      firstName: contact.firstName || '',
      lastName: contact.lastName || '',
      title: contact.title || '',
      email: contact.email || '',
      phone: contact.phone || '',
      consent: Boolean(contact.consent),
      source: contact.source || 'Manual'
    });
    setShowForm(true);
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = { ...form };
      delete payload.companyId;
      if (editing) {
        await apiRequest('/contacts/' + editing._id, { token, method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        await apiRequest('/contacts', { token, method: 'POST', body: JSON.stringify(form) });
      }
      resetForm();
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function view(contactId) {
    setError('');
    setTrackingToken('');
    setTrackingNotice('');
    try {
      const result = await apiRequest('/contacts/' + contactId, { token });
      const domain = result.data.contact.companyId?.domain;
      setTrackingSiteUrl(domain ? (domain.startsWith('http') ? domain : 'https://' + domain) : '');
      setSelected(result.data);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function createTrackingLink() {
    if (!selected?.contact?._id) return;
    setError('');
    setTrackingNotice('');
    try {
      const result = await apiRequest('/contacts/' + selected.contact._id + '/tracking-token', {
        token, method: 'POST'
      });
      setTrackingToken(result.data.token);
      setSelected((current) => ({
        ...current,
        contact: {
          ...current.contact,
          trackingTokenCreatedAt: result.data.createdAt,
          trackingTokenRevokedAt: null
        }
      }));
      setTrackingNotice('Token created. Copy the tracked link and share it with this contact.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function revokeTrackingLink() {
    if (!selected?.contact?._id) return;
    setError('');
    setTrackingNotice('');
    try {
      await apiRequest('/contacts/' + selected.contact._id + '/tracking-token', {
        token, method: 'DELETE'
      });
      setTrackingToken('');
      setSelected((current) => ({
        ...current,
        contact: { ...current.contact, trackingTokenRevokedAt: new Date().toISOString() }
      }));
      setTrackingNotice('The previous tracking link has been revoked.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function getTrackedUrl() {
    const url = new URL(trackingSiteUrl);
    const registeredDomain = normalizeHost(selected?.contact?.companyId?.domain);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Use an HTTP or HTTPS website URL.');
    if (!registeredDomain) throw new Error('Add a website domain to this company before creating a tracking link.');
    if (normalizeHost(url.hostname) !== registeredDomain) throw new Error('The link URL must use the website domain registered on this company.');
    if (!trackingToken) throw new Error('Generate a new tracking token first.');
    url.searchParams.set('mp_token', trackingToken);
    return url.toString();
  }

  async function copyTrackedUrl() {
    try {
      await navigator.clipboard.writeText(getTrackedUrl());
      setTrackingNotice('Tracked link copied. Share it with the contact.');
    } catch (copyError) {
      setError(copyError.message || 'Enter a valid website URL and allow clipboard access.');
    }
  }

  async function remove(contact) {
    if (!window.confirm('Delete ' + contact.firstName + ' ' + (contact.lastName || '') + '?')) return;
    setError('');
    try {
      await apiRequest('/contacts/' + contact._id, { token, method: 'DELETE' });
      if (selected?.contact?._id === contact._id) setSelected(null);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="data-page">
      <div className="page-heading">
        <div><span className="page-kicker">RELATIONSHIP MANAGEMENT</span><h2>Contacts</h2><p>People and decision-makers connected to your accounts.</p></div>
        <button className="primary-action" onClick={startCreate}><Plus size={16} />Add contact</button>
      </div>

      {showForm && (
        <form className="data-form" onSubmit={submit}>
          <div className="form-title">{editing ? 'Edit contact' : 'Add a contact'}</div>
          <div className="form-grid">
            <label>Company<select required disabled={Boolean(editing)} value={form.companyId} onChange={(event) => setForm({ ...form, companyId: event.target.value })}><option value="">Select company</option>{companies.map((company) => <option value={company._id} key={company._id}>{company.name}</option>)}</select></label>
            <label>First name<input required value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} /></label>
            <label>Last name<input value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} /></label>
            <label>Job title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
            <label>Work email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
            <label>Phone<input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
            <label>Source<select value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })}>{['Website', 'Referral', 'Event', 'Manual', 'Other'].map((source) => <option key={source}>{source}</option>)}</select></label>
          </div>
          <label className="consent-field"><input type="checkbox" checked={form.consent} onChange={(event) => setForm({ ...form, consent: event.target.checked })} /> Contact has consented to relevant business communication.</label>
          <div className="form-actions">
            <button type="button" className="secondary-action" onClick={resetForm}>Cancel</button>
            <button className="primary-action" disabled={saving || (!editing && !companies.length)}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Save contact'}</button>
          </div>
        </form>
      )}

      {error && <div className="inline-error">{error}</div>}

      {selected && (
        <section className="panel account-detail">
          <div className="panel-title">
            <div><span className="page-kicker">CONTACT DETAILS</span><h3>{selected.contact.firstName} {selected.contact.lastName}</h3><p>{selected.contact.title || 'Contact'} · {selected.contact.companyId?.name || 'Company'}</p></div>
            <button className="icon-action" onClick={() => setSelected(null)} aria-label="Close contact details"><X size={18} /></button>
          </div>
          <div className="account-detail-meta">
            <div><small>Email</small><strong>{selected.contact.email || '—'}</strong></div>
            <div><small>Phone</small><strong>{selected.contact.phone || '—'}</strong></div>
            <div><small>Source</small><strong>{selected.contact.source || 'Manual'}</strong></div>
            <div><small>Consent</small><strong>{selected.contact.consent ? 'Recorded' : 'Not recorded'}</strong></div>
          </div>
          <div className="account-related-grid">
            <div>
              <h4><Link2 size={15} /> Website tracking link</h4>
              <p className="empty-copy">Create a unique link for this contact. Their visits are attributed only after they accept the website's consent banner.</p>
              {!selected.contact.companyId?.domain && <p className="inline-error">Add the company's website domain in its account details before creating a tracking link.</p>}
              <label>Website URL<input type="url" placeholder="https://your-website.example/" value={trackingSiteUrl} onChange={(event) => setTrackingSiteUrl(event.target.value)} /></label>
              <div className="form-actions">
                <button className="primary-action" type="button" disabled={!selected.contact.companyId?.domain} onClick={createTrackingLink}><Link2 size={14} />Generate new link</button>
                {selected.contact.trackingTokenCreatedAt && !selected.contact.trackingTokenRevokedAt && (
                  <button className="secondary-action" type="button" onClick={revokeTrackingLink}>Revoke active link</button>
                )}
              </div>
              {trackingToken && (
                <div className="form-actions">
                  <code>{trackingToken}</code>
                  <button className="secondary-action" type="button" onClick={copyTrackedUrl}><Copy size={14} />Copy tracked link</button>
                </div>
              )}
              {trackingNotice && <p className="empty-copy" role="status"><ShieldCheck size={14} />{trackingNotice}</p>}
            </div>
            <div><h4>Linked leads ({selected.summary?.leads ?? selected.leads?.length ?? 0})</h4>{selected.leads?.length ? selected.leads.map((lead) => <article className="related-record" key={lead._id}><strong>{lead.status}</strong><small>{lead.companyId?.name || 'Company'} · {lead.ownerId?.name || 'Unassigned'}</small></article>) : <p className="empty-copy">No leads linked to this contact.</p>}</div>
          </div>
        </section>
      )}

      <div className="table-toolbar">
        <div className="search-field"><Search size={16} /><input aria-label="Search contacts" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email or title" /></div>
        <span className="record-count">{contacts.length} contacts</span>
      </div>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead><tr><th>Contact</th><th>Company</th><th>Job title</th><th>Email</th><th>Consent</th><th>Actions</th></tr></thead>
          <tbody>
            {contacts.length === 0 ? <tr><td colSpan="6" className="table-empty"><Users size={22} /><strong>No contacts found</strong><span>Add a contact to an account you can access.</span></td></tr> :
              contacts.map((contact) => (
                <tr key={contact._id}>
                  <td><strong>{contact.firstName} {contact.lastName}</strong></td>
                  <td>{contact.companyId?.name || '—'}</td>
                  <td>{contact.title || '—'}</td>
                  <td>{contact.email || '—'}</td>
                  <td><span className={contact.consent ? 'consent-yes' : 'consent-no'}>{contact.consent ? 'Consented' : 'Not recorded'}</span></td>
                  <td className="row-actions">
                    <button className="secondary-action" onClick={() => view(contact._id)} title="View"><Eye size={14} /></button>
                    <button className="secondary-action" onClick={() => startEdit(contact)} title="Edit"><Pencil size={14} /></button>
                    <button className="secondary-action" onClick={() => remove(contact)} title="Delete"><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>
    </section>
  );
}
