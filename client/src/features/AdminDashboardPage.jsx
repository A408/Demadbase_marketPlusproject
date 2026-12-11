import { useCallback, useEffect, useState } from 'react';
import {
  Activity, ArrowRight, Building2, CheckSquare, CircleDollarSign,
  Megaphone, RefreshCw, ShieldCheck, Target, Users, UserCog
} from 'lucide-react';
import { apiRequest } from '../services/api.js';

const money = (value) => Number(value || 0).toLocaleString('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0
});

const shortcuts = [
  { label: 'Manage users & roles', page: 'Users', icon: UserCog, detail: 'Create accounts and control access' },
  { label: 'Review accounts', page: 'Accounts', icon: Building2, detail: 'Inspect the complete account portfolio' },
  { label: 'Review sales pipeline', page: 'Leads', icon: Target, detail: 'Track opportunities and lead stages' },
  { label: 'Manage campaigns', page: 'Campaigns', icon: Megaphone, detail: 'Review targeting and campaign outcomes' },
  { label: 'Open analytics', page: 'Analytics', icon: Activity, detail: 'Explore trends and business performance' }
];

export default function AdminDashboardPage({ token, onNavigate }) {
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [analyticsResult, usersResult] = await Promise.all([
        apiRequest('/analytics/overview?period=30', { token }),
        apiRequest('/users?limit=100', { token })
      ]);
      setAnalytics(analyticsResult.data);
      setUsers(usersResult.data || []);
      setTotalUsers(usersResult.meta?.total ?? usersResult.data?.length ?? 0);
    } catch (requestError) {
      setError(requestError.message || 'Unable to load the admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const kpis = analytics?.kpis || {};
  const activeUsers = users.filter((item) => item.active).length;
  const inactiveUsers = users.filter((item) => !item.active).length;
  const recentUsers = users.slice(0, 5);
  const pipeline = analytics?.leadPipeline || [];
  const maxStageCount = Math.max(1, ...pipeline.map((item) => item.count || 0));

  return (
    <section className="data-page admin-dashboard">
      <div className="page-heading admin-dashboard-heading">
        <div>
          <span className="page-kicker">ADMINISTRATION · CONTROL CENTER</span>
          <h2>Admin dashboard</h2>
          <p>Workspace health, business performance and access controls in one place.</p>
        </div>
        <button className="secondary-action" onClick={load} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'spin' : ''} /> {loading ? 'Refreshing…' : 'Refresh data'}
        </button>
      </div>

      <div className="admin-security-note">
        <ShieldCheck size={17} />
        <span>Administrator access · Workspace-wide reporting · Changes are enforced by the backend</span>
      </div>

      {error && <div className="inline-error" role="alert">{error}</div>}

      <div className="admin-kpi-grid">
        <article className="metric-card"><span><Users size={15}/> Workspace users</span><strong>{loading && !analytics ? '—' : totalUsers}</strong><small>{activeUsers} active · {inactiveUsers} inactive in latest 100</small></article>
        <article className="metric-card"><span><Building2 size={15}/> Accounts</span><strong>{kpis.companies ?? '—'}</strong><small>{kpis.highIntentAccounts ?? 0} high-intent accounts</small></article>
        <article className="metric-card"><span><Target size={15}/> Leads</span><strong>{kpis.leads ?? '—'}</strong><small>{kpis.convertedLeads ?? 0} converted · {kpis.conversionRate ?? 0}% conversion</small></article>
        <article className="metric-card"><span><CheckSquare size={15}/> Task workload</span><strong>{kpis.openTasks ?? '—'}</strong><small>{kpis.overdueTasks ?? 0} overdue tasks</small></article>
        <article className="metric-card"><span><Megaphone size={15}/> Active campaigns</span><strong>{kpis.activeCampaigns ?? '—'}</strong><small>{kpis.campaigns ?? 0} campaigns in total</small></article>
        <article className="metric-card"><span><CircleDollarSign size={15}/> Attributed revenue</span><strong>{money(kpis.attributedRevenue)}</strong><small>Recorded campaign attribution</small></article>
      </div>

      <div className="admin-business-grid">
        <article className="panel admin-revenue-panel">
          <div className="panel-title"><div><h3>Commercial performance</h3><p>Values calculated from saved CRM records</p></div><span className="period">Last 30 days</span></div>
          <div className="admin-finance-stats">
            <div><span>Open pipeline value</span><strong>{money(kpis.pipelineValue)}</strong><small>Estimated value of non-converted, non-lost leads</small></div>
            <div><span>Campaign attributed revenue</span><strong>{money(kpis.attributedRevenue)}</strong><small>Revenue recorded against converted campaign accounts</small></div>
            <div><span>Lead conversion rate</span><strong>{kpis.conversionRate ?? 0}%</strong><small>{kpis.convertedLeads ?? 0} converted from {kpis.leads ?? 0} leads</small></div>
          </div>
        </article>

        <article className="panel admin-pipeline-panel">
          <div className="panel-title"><div><h3>Lead pipeline</h3><p>All workspace leads by stage</p></div></div>
          {pipeline.length ? <div className="admin-stage-list">{pipeline.map((item) => <div className="admin-stage-row" key={item.stage}><div><span>{item.stage}</span><strong>{item.count}</strong></div><div className="admin-stage-track"><i style={{ width: (item.count / maxStageCount * 100) + '%' }}/></div><small>{money(item.value)}</small></div>)}</div> : <p className="empty-copy">No lead records are available yet.</p>}
        </article>
      </div>

      <div className="admin-lower-grid">
        <article className="panel admin-shortcuts-panel">
          <div className="panel-title"><div><h3>Administration shortcuts</h3><p>Jump directly to a workspace control</p></div></div>
          <div className="admin-shortcuts">{shortcuts.map(({ label, page, icon: Icon, detail }) => <button type="button" className="admin-shortcut" key={page} onClick={() => onNavigate(page)}><span className="admin-shortcut-icon"><Icon size={17}/></span><span><strong>{label}</strong><small>{detail}</small></span><ArrowRight size={15}/></button>)}</div>
        </article>

        <article className="panel admin-users-panel">
          <div className="panel-title"><div><h3>Recently added users</h3><p>{totalUsers} users in the workspace</p></div><button className="text-action" onClick={() => onNavigate('Users')}>Manage all</button></div>
          {recentUsers.length ? <div className="admin-recent-users">{recentUsers.map((item) => <div className="admin-recent-user" key={item._id}><span className="admin-user-avatar">{item.name.split(' ').map((part) => part[0]).slice(0,2).join('').toUpperCase()}</span><span><strong>{item.name}</strong><small>{item.email} · {item.role}</small></span><i className={item.active ? 'admin-user-status active' : 'admin-user-status'}>{item.active ? 'Active' : 'Inactive'}</i></div>)}</div> : <p className="empty-copy">No workspace users found.</p>}
          <button type="button" className="secondary-action admin-user-cta" onClick={() => onNavigate('Users')}><UserCog size={14}/> Open user management</button>
        </article>
      </div>
      <p className="analytics-footnote">Dashboard data comes from the authenticated analytics and user APIs. Pipeline value is an estimate, not booked revenue. Active/inactive counts reflect the latest 100 users shown by the user API.</p>
    </section>
  );
}
