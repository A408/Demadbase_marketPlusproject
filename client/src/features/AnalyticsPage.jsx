import { useCallback, useEffect, useState } from 'react';
import { ChartNoAxesCombined, RefreshCw, TrendingUp, Target, Users, CheckSquare, Activity } from 'lucide-react';
import { apiRequest } from '../services/api.js';

function money(value) {
  return Number(value || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
}

export default function AnalyticsPage({ token }) {
  const [period, setPeriod] = useState('30');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await apiRequest('/analytics/overview?period=' + period, { token });
      setData(result.data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [token, period]);

  useEffect(() => { load(); }, [load]);

  const kpis = data?.kpis || {};
  const maxActivity = Math.max(1, ...(data?.activityTrend || []).map((item) => item.count));

  return (
    <section className="data-page analytics-page">
      <div className="page-heading">
        <div><span className="page-kicker">BUSINESS PERFORMANCE</span><h2>Analytics dashboard</h2><p>Role-scoped account, pipeline, activity and campaign performance.</p></div>
        <div className="analytics-toolbar">
          <select aria-label="Reporting period" value={period} onChange={(event) => setPeriod(event.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select>
          <button className="icon-action" onClick={load} title="Refresh"><RefreshCw size={16} /></button>
        </div>
      </div>

      {error && <div className="inline-error">{error}</div>}
      {loading && !data ? <div className="module-placeholder"><ChartNoAxesCombined size={25} /><strong>Loading analytics…</strong><span>Aggregating your workspace metrics.</span></div> : (
        <>
          <div className="analytics-kpi-grid">
            <article className="metric-card"><span><Building2Icon />Target accounts</span><strong>{kpis.companies ?? 0}</strong><small>{kpis.highIntentAccounts ?? 0} high-intent accounts</small></article>
            <article className="metric-card"><span><Users size={15} />Contacts</span><strong>{kpis.contacts ?? 0}</strong><small>Across visible accounts</small></article>
            <article className="metric-card"><span><Target size={15} />Active pipeline</span><strong>{money(kpis.pipelineValue)}</strong><small>{kpis.leads ?? 0} leads · {kpis.conversionRate ?? 0}% converted</small></article>
            <article className="metric-card"><span><CheckSquare size={15} />Open tasks</span><strong>{kpis.openTasks ?? 0}</strong><small>{kpis.overdueTasks ?? 0} overdue · {kpis.completedTasks ?? 0} completed</small></article>
            <article className="metric-card"><span><Activity size={15} />Website events</span><strong>{kpis.websiteEvents ?? 0}</strong><small>Last {data?.periodDays || period} days</small></article>
            <article className="metric-card"><span><TrendingUp size={15} />Campaign revenue</span><strong>{money(kpis.attributedRevenue)}</strong><small>{kpis.activeCampaigns ?? 0} active campaigns</small></article>
          </div>

          <div className="analytics-grid">
            <article className="panel analytics-panel">
              <div className="panel-title"><div><h3>Website activity trend</h3><p>Daily consented events</p></div><span className="period">Last {data?.periodDays || period} days</span></div>
              <div className="activity-chart" role="img" aria-label="Daily website activity bar chart">
                {(data?.activityTrend || []).map((item) => <div className="activity-chart-column" key={item.date} title={item.date + ': ' + item.count + ' events'}><span style={{ height: Math.max(3, item.count / maxActivity * 100) + '%' }} /><small>{item.date.slice(8)}</small></div>)}
              </div>
              <div className="chart-axis-labels"><span>{data?.activityTrend?.[0]?.date || '—'}</span><span>{data?.activityTrend?.at(-1)?.date || '—'}</span></div>
            </article>

            <article className="panel analytics-panel">
              <div className="panel-title"><div><h3>Intent distribution</h3><p>Visible accounts by buying-intent band</p></div></div>
              <div className="distribution-list">
                {(data?.intentDistribution || []).map((item) => {
                  const total = Math.max(1, (data?.kpis?.companies || 0));
                  return <div className="distribution-row" key={item.band}><div><strong>{item.band}</strong><span>{item.count}</span></div><div className="distribution-track"><i className={'band-' + item.band.toLowerCase()} style={{ width: (item.count / total * 100) + '%' }} /></div></div>;
                })}
                {!data?.intentDistribution?.length && <p className="empty-copy">No intent data yet.</p>}
              </div>
              <div className="activity-type-list">{(data?.activityByType || []).map((item) => <span key={item.eventType}>{item.eventType.replace('_', ' ')} <strong>{item.count}</strong></span>)}</div>
            </article>

            <article className="panel analytics-panel pipeline-panel">
              <div className="panel-title"><div><h3>Lead pipeline</h3><p>Opportunity volume and estimated value by stage</p></div></div>
              <div className="pipeline-table">
                {(data?.leadPipeline || []).map((item) => <div className="pipeline-row" key={item.stage}><span>{item.stage}</span><strong>{item.count}</strong><small>{money(item.value)}</small></div>)}
                {!data?.leadPipeline?.length && <p className="empty-copy">No lead pipeline records in this reporting scope.</p>}
              </div>
            </article>

            {(data?.campaignPerformance || []).length > 0 && (
              <article className="panel analytics-panel campaign-performance-panel">
                <div className="panel-title"><div><h3>Campaign performance</h3><p>Account engagement and attributed revenue</p></div></div>
                <div className="data-table-wrap"><table className="data-table"><thead><tr><th>Campaign</th><th>Status</th><th>Accounts</th><th>Responses</th><th>Conversions</th><th>Revenue</th></tr></thead><tbody>{data.campaignPerformance.map((campaign) => <tr key={campaign.id}><td><strong>{campaign.name}</strong></td><td>{campaign.status}</td><td>{campaign.totalAccounts}</td><td>{campaign.responses}</td><td>{campaign.conversions}</td><td>{money(campaign.attributedRevenue)}</td></tr>)}</tbody></table></div>
              </article>
            )}
          </div>
          <p className="analytics-footnote">Generated {data?.generatedAt ? new Date(data.generatedAt).toLocaleString('en-IN') : '—'}. Metrics are calculated from persisted MarketPulse records and limited to your role's access scope.</p>
        </>
      )}
    </section>
  );
}

function Building2Icon() {
  return <Users size={15} />;
}
