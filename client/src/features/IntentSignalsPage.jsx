import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw, Eye, X } from 'lucide-react';
import { apiRequest } from '../services/api.js';

const eventTypes = ['homepage', 'product', 'pricing', 'brochure', 'contact', 'repeat_visit'];

export default function IntentSignalsPage({ token }) {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [events, setEvents] = useState([]);
  const [eventType, setEventType] = useState('');
  const [activityLoading, setActivityLoading] = useState(false);
  const [intentDetail, setIntentDetail] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await apiRequest('/companies?limit=100', { token });
      setCompanies((result.data || []).sort((a, b) => (b.intentScore || 0) - (a.intentScore || 0)));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  async function loadActivities(company, filter = eventType) {
    setSelected(company);
    setActivityLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (filter) params.set('eventType', filter);
      const [activityResult, intentResult] = await Promise.all([
        apiRequest('/tracking/companies/' + company._id + '?' + params.toString(), { token }),
        apiRequest('/intent/companies/' + company._id, { token })
      ]);
      setEvents(activityResult.data || []);
      setIntentDetail(intentResult.data || null);
    } catch (requestError) {
      setError(requestError.message);
      setEvents([]);
      setIntentDetail(null);
    } finally {
      setActivityLoading(false);
    }
  }

  async function changeEventType(value) {
    setEventType(value);
    if (selected) await loadActivities(selected, value);
  }

  return (
    <section className="data-page">
      <div className="page-heading">
        <div><span className="page-kicker">BUYING SIGNALS</span><h2>Intent signals</h2><p>Prioritize accounts using consented website activity and explainable scoring.</p></div>
        <button className="icon-action" onClick={load} title="Refresh"><RefreshCw size={16} /></button>
      </div>

      <div className="intent-summary">
        <div><span>High intent</span><strong>{companies.filter((company) => company.intentBand === 'High').length}</strong><small>Score 70–100</small></div>
        <div><span>Medium intent</span><strong>{companies.filter((company) => company.intentBand === 'Medium').length}</strong><small>Score 40–69</small></div>
        <div><span>Low intent</span><strong>{companies.filter((company) => !company.intentBand || company.intentBand === 'Low').length}</strong><small>Score 0–39</small></div>
      </div>

      {error && <div className="inline-error">{error}</div>}

      {selected && (
        <section className="panel account-detail">
          <div className="panel-title">
            <div><span className="page-kicker">WEBSITE ACTIVITY</span><h3>{selected.name}</h3><p>Consented visitor events retained for up to 365 days.</p></div>
            <button className="icon-action" onClick={() => { setSelected(null); setEvents([]); setIntentDetail(null); }} aria-label="Close activity timeline"><X size={18} /></button>
          </div>
          <div className="intent-breakdown">
            <div className="intent-breakdown-heading"><h4>Score breakdown</h4><strong>{intentDetail?.score ?? selected.intentScore ?? 0}/100 · {intentDetail?.band || selected.intentBand || 'Low'}</strong></div>
            <div className="intent-breakdown-grid">
              {Object.entries(intentDetail?.breakdown || {}).map(([type, value]) => <div key={type}><span>{type.replace('_', ' ')}</span><strong>{value.count} events</strong><small>{value.points} points</small></div>)}
            </div>
            <h4>Score history</h4>
            {intentDetail?.history?.length ? intentDetail.history.slice(0, 8).map((snapshot) => <div className="intent-history-row" key={snapshot._id}><span>{snapshot.band} · {snapshot.score}/100</span><small>{new Date(snapshot.createdAt).toLocaleString('en-IN')}</small></div>) : <p className="empty-copy">No score snapshots recorded yet.</p>}
          </div>
          <div className="table-toolbar">
            <select aria-label="Filter activity event type" value={eventType} onChange={(event) => changeEventType(event.target.value)}>
              <option value="">All event types</option>
              {eventTypes.map((type) => <option key={type}>{type}</option>)}
            </select>
            <span className="record-count">{events.length} events</span>
          </div>
          {activityLoading ? <p>Loading activity…</p> : events.length === 0 ? <p className="empty-copy">No activity recorded for this account yet.</p> : (
            <div className="activity-timeline">
              {events.map((event) => (
                <article className="activity-event" key={event._id}>
                  <span className="activity-event-points">+{event.points}</span>
                  <div><strong>{event.eventType.replace('_', ' ')}</strong><small>{event.pagePath} · Visitor {event.visitorId.slice(0, 8)}…</small><time>{new Date(event.occurredAt).toLocaleString('en-IN')}</time></div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="data-table-wrap">
        <table className="data-table">
          <thead><tr><th>Account</th><th>Intent score</th><th>Intent band</th><th>Lifecycle</th><th>Last updated</th><th>Activity</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan="6" className="table-empty">Loading intent scores…</td></tr> :
              companies.length === 0 ? <tr><td colSpan="6" className="table-empty"><Activity size={22} /><strong>No account signals yet</strong><span>Add accounts and enable consent-based activity tracking to start calculating intent.</span></td></tr> :
              companies.map((company) => (
                <tr key={company._id}>
                  <td><strong>{company.name}</strong><small>{company.domain || 'No domain added'}</small></td>
                  <td><div className="score-cell"><strong>{company.intentScore || 0}/100</strong><div className="score-track"><i style={{ width: (company.intentScore || 0) + '%' }} /></div></div></td>
                  <td><span className={'intent-pill ' + (company.intentBand || 'Low').toLowerCase()}>{company.intentBand || 'Low'}</span></td>
                  <td>{company.lifecycle || 'Prospect'}</td>
                  <td>{new Date(company.updatedAt).toLocaleDateString('en-IN')}</td>
                  <td><button className="secondary-action" onClick={() => loadActivities(company)}><Eye size={14} />View</button></td>
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>

      <p className="intent-note">Scoring is server-controlled: homepage +5 · product +10 · pricing +20 · brochure +15 · contact +30 · repeat visit +10. Scores are capped at 100.</p>
    </section>
  );
}
