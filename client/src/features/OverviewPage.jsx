import { useCallback, useEffect, useState } from 'react';
import { Activity, Building2, Target, Megaphone, RefreshCw } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export default function OverviewPage({ token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const result = await apiRequest('/analytics/overview?period=30', { token });
      setData(result.data);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [token]);
  useEffect(() => { load(); }, [load]);
  const kpis = data?.kpis || {};

  return (
    <>
      <section className="welcome"><div><span className="pill">OVERVIEW</span><h2>Your revenue intelligence, in one place.</h2><p>Understand account activity, prioritize buying intent, and keep every opportunity moving.</p></div><div className="welcome-orbit"><div className="orbit-ring ring-one"/><div className="orbit-ring ring-two"/><div className="orbit-core"><Activity size={28}/></div></div></section>
      {error && <div className="inline-error">{error}</div>}
      <section className="section-heading"><div><h3>Performance snapshot</h3><p>Live metrics from your accessible MarketPulse records.</p></div><span className="period">Last 30 days <button className="icon-action" onClick={load} title="Refresh"><RefreshCw size={13}/></button></span></section>
      <section className="metric-grid">
        {[
          ['Target accounts', kpis.companies ?? '—', 'Companies in your scope'],
          ['Active leads', kpis.leads ?? '—', 'Across your pipeline'],
          ['High-intent accounts', kpis.highIntentAccounts ?? '—', 'Score 70 and above'],
          ['Campaigns running', kpis.activeCampaigns ?? '—', 'Active marketing campaigns']
        ].map(([name,value,note])=><article className="metric-card" key={name}><span>{name}</span><strong>{value}</strong><small>{note}</small></article>)}
      </section>
      <section className="bottom-grid">
        <article className="panel"><div className="panel-title"><div><h3>Account activity</h3><p>Consented website signals over the last 30 days</p></div></div>
          <div className="overview-stat-row"><div><Activity size={18}/><strong>{kpis.websiteEvents ?? 0}</strong><small>Website events</small></div><div><Building2 size={18}/><strong>{kpis.contacts ?? 0}</strong><small>Contacts</small></div><div><Target size={18}/><strong>{kpis.conversionRate ?? 0}%</strong><small>Lead conversion</small></div></div>
          <div className="overview-trend">{(data?.activityTrend || []).slice(-14).map((item) => <span key={item.date} title={item.date + ': ' + item.count} style={{ height: Math.max(3, item.count * 5) + 'px' }} />)}</div>
        </article>
        <article className="panel"><div className="panel-title"><div><h3>Pipeline health</h3><p>Current follow-up workload</p></div></div>
          <div className="health-row"><span>Open tasks</span><strong>{kpis.openTasks ?? 0}</strong></div><div className="health-row"><span>Overdue tasks</span><strong className="overdue-number">{kpis.overdueTasks ?? 0}</strong></div><div className="health-row"><span>Completed tasks</span><strong>{kpis.completedTasks ?? 0}</strong></div><div className="health-row"><span>Pipeline value</span><strong>{Number(kpis.pipelineValue || 0).toLocaleString('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0})}</strong></div>
        </article>
      </section>
    </>
  );
}
