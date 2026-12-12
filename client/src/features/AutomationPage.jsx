import { useCallback, useEffect, useState } from 'react';
import { Activity, AlarmClock, ArrowRight, Bot, CalendarClock, CheckCircle2, Clock3, Play, RefreshCw, ShieldCheck, Sparkles, Target, Zap } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import './automation-page.css';

const automationRules = [
  { icon: Target, title: 'Stale lead follow-up', description: 'Create a follow-up task when a New or Contacted lead has no activity for 24 hours.', state: 'AUTOMATIC' },
  { icon: CalendarClock, title: 'Campaign audience enrollment', description: 'Add matching accounts to active campaigns using their saved audience rules. No email is sent automatically.', state: 'AUTOMATIC' },
  { icon: AlarmClock, title: 'Task reminders', description: 'Notify task owners about tasks due within one hour and tasks that become overdue.', state: 'AUTOMATIC' },
  { icon: Sparkles, title: 'AI business insights', description: 'Use Groq-powered Copilot to analyse role-scoped workspace data and generate on-demand recommendations.', state: 'ON DEMAND' }
];

function Metric({ icon: Icon, label, value, detail }) {
  return <article className="automation-metric"><span className="automation-metric-icon"><Icon size={18}/></span><small>{label}</small><strong>{value ?? '—'}</strong><span>{detail}</span></article>;
}

export default function AutomationPage({ token, user }) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const result = await apiRequest('/automation/overview', { token });
      setOverview(result.data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  async function runNow() {
    setRunning(true); setError(''); setNotice('');
    try {
      const result = await apiRequest('/automation/run', { token, method: 'POST', body: JSON.stringify({}) });
      const data = result.data;
      setNotice(`Run completed: ${data.followUpsCreated} follow-up task(s), ${data.campaignAccountsEnrolled} campaign account(s), ${data.reminders.dueSoon} due-soon reminder(s), ${data.reminders.overdue} overdue reminder(s).`);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setRunning(false);
    }
  }

  const metrics = overview?.metrics;
  return <section className="automation-page">
    <div className="automation-hero">
      <div><span className="automation-kicker"><span/> WORKFLOW ENGINE / LIVE</span><h2>Less busywork.<br/><em>More momentum.</em></h2><p>Automate the repeatable parts of your revenue workflow while keeping people in control of customer-facing decisions.</p></div>
      <div className="automation-orbit" aria-hidden="true"><span/><span/><span/><div><Bot size={38}/><small>MP / AI</small></div></div>
    </div>
    {error && <div className="automation-alert" role="alert">{error}</div>}
    {notice && <div className="automation-success" role="status"><CheckCircle2 size={17}/>{notice}</div>}
    <div className="automation-section-heading"><div><span>WORKSPACE PULSE</span><h3>Automation overview</h3></div><button className="automation-refresh" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
    <div className="automation-metrics">
      <Metric icon={Target} label="Follow-ups ready" value={loading ? '…' : metrics?.followUpsReady} detail="Leads inactive for 24+ hours"/>
      <Metric icon={Activity} label="Open tasks" value={loading ? '…' : metrics?.openTasks} detail="Across your accessible team"/>
      <Metric icon={Clock3} label="Due in one hour" value={loading ? '…' : metrics?.dueSoon} detail="Upcoming task reminders"/>
      <Metric icon={Zap} label="Active campaigns" value={loading ? '…' : metrics?.activeCampaigns} detail="Campaigns being audience-synced"/>
    </div>
    <div className="automation-section-heading"><div><span>CONNECTED WORKFLOWS</span><h3>What runs automatically</h3></div><span className="automation-live"><i/> ENGINE ENABLED</span></div>
    <div className="automation-rule-grid">{automationRules.map(({icon:Icon,title,description,state})=><article className="automation-rule" key={title}><div className="automation-rule-top"><span><Icon size={18}/></span><small>{state}</small></div><h4>{title}</h4><p>{description}</p></article>)}</div>
    <div className="automation-run-card"><div><span className="automation-kicker"><span/> CONTROLLED EXECUTION</span><h3>Run the workflow engine</h3><p>Runs eligible lead follow-ups, campaign audience sync and task reminder checks. Existing records are protected by idempotent keys.</p></div>{user?.role === 'Admin' ? <button onClick={runNow} disabled={running}><Play size={15}/>{running ? 'Running…' : 'Run automations now'}<ArrowRight size={15}/></button> : <span className="automation-admin-note"><ShieldCheck size={15}/> Admin approval required for manual runs</span>}</div>
    <p className="automation-footnote"><ShieldCheck size={14}/> Automation creates internal tasks and notifications. It does not send marketing emails, change lead owners, or make irreversible customer-facing changes.</p>
  </section>;
}
