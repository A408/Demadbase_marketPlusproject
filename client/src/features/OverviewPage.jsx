import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Building2, Target, Megaphone, RefreshCw, ArrowRight, CheckCircle2, Circle, Sparkles } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export default function OverviewPage({ token, onNavigate, user }) {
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
  const onboardingSteps = useMemo(() => {
    const steps = [
      { id: 'account', title: 'Add your first target account', description: 'Create a company record to start building your pipeline.', page: 'Accounts', done: Number(kpis.companies || 0) > 0, icon: Building2 },
      { id: 'contact', title: 'Add a key contact', description: 'Connect a person to an account and keep relationship details together.', page: 'Contacts', done: Number(kpis.contacts || 0) > 0, icon: Circle },
      { id: 'lead', title: 'Create your first lead', description: 'Turn a potential opportunity into a trackable sales action.', page: 'Leads', done: Number(kpis.leads || 0) > 0, icon: Target },
      { id: 'signal', title: 'Review account intent signals', description: 'Learn which accounts are showing buying interest.', page: 'Intent Signals', done: Number(kpis.websiteEvents || 0) > 0, icon: Activity }
    ];
    return user?.role === 'Marketing Manager' ? steps.filter((step) => !['contact', 'lead'].includes(step.id)) : steps;
  }, [kpis.companies, kpis.contacts, kpis.leads, kpis.websiteEvents, user?.role]);
  const completedSteps = onboardingSteps.filter((step) => step.done).length;
  const onboardingComplete = onboardingSteps.length > 0 && completedSteps === onboardingSteps.length;

  return (
    <>
      <section className="welcome"><div><span className="pill">OVERVIEW</span><h2>Your revenue intelligence, in one place.</h2><p>Understand account activity, prioritize buying intent, and keep every opportunity moving.</p></div><div className="welcome-orbit"><div className="orbit-ring ring-one"/><div className="orbit-ring ring-two"/><div className="orbit-core"><Activity size={28}/></div></div></section>
      {error && <div className="inline-error">{error}</div>}
      {data && !onboardingComplete && <section className="getting-started" aria-labelledby="getting-started-title">
        <div className="getting-started-heading"><div><span className="getting-started-kicker"><Sparkles size={13}/> QUICK START</span><h3 id="getting-started-title">Your first steps with MarketPulse</h3><p>Complete these basics to get useful insights from your workspace.</p></div><div className="getting-started-progress"><strong>{completedSteps}/{onboardingSteps.length}</strong><span>completed</span></div></div>
        <div className="getting-started-track"><span style={{ width: ((completedSteps / onboardingSteps.length) * 100) + '%' }}/></div>
        <div className="getting-started-list">{onboardingSteps.map((step, index) => <article className={step.done ? 'getting-started-step is-done' : 'getting-started-step'} key={step.id}>
          <span className="getting-started-check">{step.done ? <CheckCircle2 size={19}/> : <span>{index + 1}</span>}</span>
          <div className="getting-started-copy"><strong>{step.title}</strong><small>{step.description}</small></div>
          <button type="button" className="getting-started-action" onClick={() => onNavigate?.(step.page)}>{step.done ? 'View' : 'Start'} <ArrowRight size={14}/></button>
        </article>)}</div>
      </section>}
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
