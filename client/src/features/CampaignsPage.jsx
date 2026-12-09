import { useCallback, useEffect, useState } from 'react';
import { Megaphone, Plus, Users, RefreshCw, Eye, Target, X, Save } from 'lucide-react';
import { apiRequest } from '../services/api.js';

const campaignStatuses = ['Draft', 'Planned', 'Active', 'Paused', 'Completed'];
const accountStatuses = ['Targeted', 'Engaged', 'Responded', 'Converted', 'Suppressed'];

const emptyForm = {
  name: '', channel: 'Email', budget: 0, startAt: '', endAt: '', description: '',
  audienceRules: { industry: '', intentBand: '', lifecycle: '' }
};

export default function CampaignsPage({ token }) {
  const [campaigns, setCampaigns] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [summaries, setSummaries] = useState({});
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [targetId, setTargetId] = useState('');
  const [targetCompanies, setTargetCompanies] = useState([]);
  const [eligibleCount, setEligibleCount] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [campaignAccounts, setCampaignAccounts] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [campaignResult, companyResult] = await Promise.all([
        apiRequest('/campaigns', { token }),
        apiRequest('/companies?limit=100', { token })
      ]);
      setCampaigns(campaignResult.data || []);
      setCompanies(companyResult.data || []);
      const pairs = await Promise.all((campaignResult.data || []).map(async (campaign) => {
        try {
          const result = await apiRequest('/campaigns/' + campaign._id + '/summary', { token });
          return [campaign._id, result.data];
        } catch {
          return [campaign._id, null];
        }
      }));
      setSummaries(Object.fromEntries(pairs));
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  async function create(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const audienceRules = Object.fromEntries(Object.entries(form.audienceRules).filter(([, value]) => value));
      await apiRequest('/campaigns', {
        token,
        method: 'POST',
        body: JSON.stringify({
          ...form,
          audienceRules,
          budget: Number(form.budget),
          startAt: form.startAt ? new Date(form.startAt).toISOString() : null,
          endAt: form.endAt ? new Date(form.endAt).toISOString() : null
        })
      });
      setForm(emptyForm);
      setShowForm(false);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function previewAudience(campaignId) {
    setError('');
    setSelectedCampaign(null);
    try {
      const result = await apiRequest('/campaigns/' + campaignId + '/audience-preview', { token });
      setTargetId(campaignId);
      setTargetCompanies(result.data.sample || []);
      setEligibleCount(result.data.eligibleCount || 0);
      setSelectedIds([]);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function targetAccounts(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/campaigns/' + targetId + '/accounts', {
        token,
        method: 'POST',
        body: JSON.stringify({ companyIds: selectedIds })
      });
      setTargetId('');
      setTargetCompanies([]);
      setSelectedIds([]);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function viewAccounts(campaign) {
    setError('');
    setTargetId('');
    try {
      const result = await apiRequest('/campaigns/' + campaign._id + '/accounts', { token });
      setSelectedCampaign(campaign);
      setCampaignAccounts(result.data || []);
      setDrafts(Object.fromEntries((result.data || []).map((item) => [item.companyId._id, {
        status: item.status,
        attributedRevenue: item.attributedRevenue || 0,
        result: item.result || ''
      }])));
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function saveAccountOutcome(item) {
    const companyId = item.companyId._id;
    const draft = drafts[companyId] || {};
    setSaving(true);
    setError('');
    try {
      await apiRequest('/campaigns/' + selectedCampaign._id + '/accounts/' + companyId, {
        token,
        method: 'PATCH',
        body: JSON.stringify({
          status: draft.status,
          attributedRevenue: Number(draft.attributedRevenue || 0),
          result: draft.result || ''
        })
      });
      await Promise.all([load(), viewAccounts(selectedCampaign)]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(id, status) {
    setError('');
    try {
      await apiRequest('/campaigns/' + id, { token, method: 'PATCH', body: JSON.stringify({ status }) });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const industries = [...new Set(companies.map((company) => company.industry).filter(Boolean))].sort();

  return (
    <section className="data-page">
      <div className="page-heading">
        <div><span className="page-kicker">ACCOUNT-BASED MARKETING</span><h2>Campaigns</h2><p>Plan campaigns, target accounts and track engagement outcomes.</p></div>
        <button className="primary-action" onClick={() => setShowForm((value) => !value)}><Plus size={16} />New campaign</button>
      </div>

      {showForm && (
        <form className="data-form" onSubmit={create}>
          <div className="form-title">Create campaign</div>
          <div className="form-grid">
            <label>Campaign name<input required minLength="2" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Jewellery ERP product webinar" /></label>
            <label>Channel<select value={form.channel} onChange={(event) => setForm({ ...form, channel: event.target.value })}>{['Email', 'LinkedIn', 'Webinar', 'Event', 'Other'].map((value) => <option key={value}>{value}</option>)}</select></label>
            <label>Budget (INR)<input type="number" min="0" value={form.budget} onChange={(event) => setForm({ ...form, budget: event.target.value })} /></label>
            <label>Start date<input type="datetime-local" value={form.startAt} onChange={(event) => setForm({ ...form, startAt: event.target.value })} /></label>
            <label>End date<input type="datetime-local" value={form.endAt} onChange={(event) => setForm({ ...form, endAt: event.target.value })} /></label>
            <label>Description<input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
          </div>
          <div className="audience-rule-fields">
            <h4>Audience rules</h4>
            <div className="form-grid">
              <label>Industry<select value={form.audienceRules.industry} onChange={(event) => setForm({ ...form, audienceRules: { ...form.audienceRules, industry: event.target.value } })}><option value="">Any industry</option>{industries.map((industry) => <option key={industry}>{industry}</option>)}</select></label>
              <label>Intent band<select value={form.audienceRules.intentBand} onChange={(event) => setForm({ ...form, audienceRules: { ...form.audienceRules, intentBand: event.target.value } })}><option value="">Any intent</option>{['Low', 'Medium', 'High'].map((band) => <option key={band}>{band}</option>)}</select></label>
              <label>Lifecycle<select value={form.audienceRules.lifecycle} onChange={(event) => setForm({ ...form, audienceRules: { ...form.audienceRules, lifecycle: event.target.value } })}><option value="">Any lifecycle</option>{['Prospect', 'Customer', 'Partner', 'Inactive'].map((stage) => <option key={stage}>{stage}</option>)}</select></label>
            </div>
          </div>
          <div className="form-actions"><button type="button" className="secondary-action" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-action" disabled={saving}>{saving ? 'Saving…' : 'Create campaign'}</button></div>
        </form>
      )}

      {targetId && (
        <form className="data-form" onSubmit={targetAccounts}>
          <div className="form-title">Add target accounts</div>
          <p className="audience-preview-count">{eligibleCount} accounts match this campaign's audience rules. Showing up to 100 eligible accounts.</p>
          <label className="multi-select-label">Select eligible companies (Ctrl/Command to select multiple)
            <select multiple size="7" value={selectedIds} onChange={(event) => setSelectedIds(Array.from(event.target.selectedOptions).map((option) => option.value))}>
              {targetCompanies.map((company) => <option key={company._id} value={company._id}>{company.name} · {company.intentBand || 'Low'} intent</option>)}
            </select>
          </label>
          <div className="form-actions"><button type="button" className="secondary-action" onClick={() => setTargetId('')}>Cancel</button><button className="primary-action" disabled={saving || !selectedIds.length}>{saving ? 'Adding…' : 'Add accounts'}</button></div>
        </form>
      )}

      {error && <div className="inline-error">{error}</div>}

      {selectedCampaign && (
        <section className="panel account-detail">
          <div className="panel-title">
            <div><span className="page-kicker">CAMPAIGN OUTCOMES</span><h3>{selectedCampaign.name}</h3><p>Update each account's engagement result and attributed revenue.</p></div>
            <button className="icon-action" onClick={() => setSelectedCampaign(null)} aria-label="Close campaign accounts"><X size={18} /></button>
          </div>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead><tr><th>Account</th><th>Status</th><th>Attributed revenue (INR)</th><th>Outcome note</th><th>Save</th></tr></thead>
              <tbody>
                {campaignAccounts.length === 0 ? <tr><td colSpan="5" className="table-empty">No accounts added to this campaign yet.</td></tr> :
                  campaignAccounts.map((item) => {
                    const companyId = item.companyId._id;
                    const draft = drafts[companyId] || {};
                    return <tr key={companyId}>
                      <td><strong>{item.companyId.name}</strong><small>{item.companyId.domain || '—'}</small></td>
                      <td><select value={draft.status || item.status} onChange={(event) => setDrafts({ ...drafts, [companyId]: { ...draft, status: event.target.value } })}>{accountStatuses.map((status) => <option key={status}>{status}</option>)}</select></td>
                      <td><input type="number" min="0" value={draft.attributedRevenue ?? 0} onChange={(event) => setDrafts({ ...drafts, [companyId]: { ...draft, attributedRevenue: event.target.value } })} /></td>
                      <td><input value={draft.result || ''} onChange={(event) => setDrafts({ ...drafts, [companyId]: { ...draft, result: event.target.value } })} placeholder="Meeting booked, deal won…" /></td>
                      <td><button className="secondary-action" disabled={saving} onClick={() => saveAccountOutcome(item)}><Save size={14} />Save</button></td>
                    </tr>;
                  })
                }
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="campaign-grid">
        {campaigns.length === 0 ? <div className="module-placeholder"><Megaphone size={25} /><strong>No campaigns created</strong><span>Create a campaign and add target accounts to begin tracking engagement.</span></div> :
          campaigns.map((campaign) => {
            const summary = summaries[campaign._id] || {};
            return <article className="campaign-card" key={campaign._id}>
              <div className="campaign-card-top"><span className="campaign-channel">{campaign.channel}</span><span className={'campaign-status ' + campaign.status.toLowerCase()}>{campaign.status}</span></div>
              <h3>{campaign.name}</h3>
              <p>{campaign.description || 'No campaign description added.'}</p>
              <div className="campaign-audience-label">Audience: {Object.entries(campaign.audienceRules || {}).filter(([, value]) => value).map(([key, value]) => key + ': ' + value).join(' · ') || 'All eligible accounts'}</div>
              <div className="campaign-metrics">
                <div><strong>{summary.totalAccounts ?? 0}</strong><small>Target accounts</small></div>
                <div><strong>{summary.byStatus?.Responded || 0}</strong><small>Responses</small></div>
                <div><strong>{summary.byStatus?.Converted || 0}</strong><small>Conversions</small></div>
              </div>
              <div className="campaign-revenue"><strong>{Number(summary.attributedRevenue || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}</strong><small>Attributed revenue · {summary.conversionRate || 0}% conversion rate</small></div>
              <div className="campaign-card-actions">
                <button className="secondary-action" onClick={() => previewAudience(campaign._id)}><Target size={14} />Preview audience</button>
                <button className="secondary-action" onClick={() => viewAccounts(campaign)}><Eye size={14} />View outcomes</button>
                <select value={campaign.status} onChange={(event) => changeStatus(campaign._id, event.target.value)} aria-label={'Change status for ' + campaign.name}>{campaignStatuses.map((status) => <option key={status}>{status}</option>)}</select>
              </div>
            </article>;
          })
        }
      </div>
      <div className="campaign-toolbar"><button className="icon-action" onClick={load} title="Refresh"><RefreshCw size={16} /></button><span>{campaigns.length} campaigns</span></div>
    </section>
  );
}
