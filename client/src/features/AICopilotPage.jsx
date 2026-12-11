import { useEffect, useState } from 'react';
import { Bot, Send, Sparkles, RefreshCw, ShieldCheck, UserRound } from 'lucide-react';
import { apiRequest } from '../services/api.js';

const suggestions = [
  'Which accounts should my team prioritize this week?',
  'Summarize our lead pipeline and conversion rate.',
  'Where are the biggest follow-up risks?',
  'What does our high-intent account data tell us?'
];

export default function AICopilotPage({ token }) {
  const [question, setQuestion] = useState('');
  const [periodDays, setPeriodDays] = useState('30');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [aiStatus, setAiStatus] = useState({ state: 'checking', configured: false, provider: '', model: '' });

  useEffect(() => {
    let active = true;
    apiRequest('/ai/status', { token })
      .then((result) => {
        if (active) setAiStatus({ state: 'checked', ...result.data });
      })
      .catch(() => {
        if (active) setAiStatus({ state: 'error', configured: false, provider: '', model: '' });
      });
    return () => { active = false; };
  }, [token]);

  async function sendQuestion(value = question) {
    const trimmed = value.trim();
    if (!trimmed || loading) return;
    setMessages((current) => [...current, { role: 'user', content: trimmed }]);
    setQuestion('');
    setError('');
    setLoading(true);
    try {
      const result = await apiRequest('/ai/ask', {
        token,
        method: 'POST',
        body: JSON.stringify({ question: trimmed, periodDays: Number(periodDays) })
      });
      setMessages((current) => [...current, {
        role: 'assistant',
        content: result.data.answer,
        context: result.data.context
      }]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendQuestion();
  }

  return (
    <section className="data-page ai-copilot-page">
      <div className="page-heading">
        <div><span className="page-kicker">MARKETPULSE INTELLIGENCE</span><h2>AI Copilot</h2><p>Ask questions about the business data your role is allowed to access.</p></div>
        <label className="ai-period">Reporting period
          <select value={periodDays} onChange={(event) => setPeriodDays(event.target.value)} disabled={loading}>
            <option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option>
          </select>
        </label>
      </div>

      <div className="ai-assurance"><ShieldCheck size={16}/><span>Read-only assistant · Role-scoped data · No CRM records are changed</span></div>
      {aiStatus.configured && <p className="ai-status-note">{aiStatus.provider} · {aiStatus.model}. Send a question to verify live provider connectivity.</p>}
      {aiStatus.state === "checked" && !aiStatus.configured && <div className="ai-inline-error" role="status">The AI provider key is not configured on the backend. Add the key to Railway backend variables.</div>}
      {aiStatus.state === "error" && <div className="ai-inline-error" role="status">Could not check AI configuration. The API may be unavailable; try again later.</div>}

      <div className="ai-chat-panel">
        <div className="ai-chat-header"><div className="ai-avatar"><Bot size={19}/></div><div><strong>MarketPulse Copilot</strong><small>Business intelligence assistant</small></div><span className={'ai-online ' + (aiStatus.configured ? 'is-configured' : 'is-unavailable')}><i/>{aiStatus.state === 'checking' ? 'Checking' : aiStatus.configured ? 'Configuration detected' : 'Not configured'}</span></div>
        <div className="ai-chat-body" aria-live="polite">
          {messages.length === 0 && <div className="ai-welcome"><div className="ai-welcome-icon"><Sparkles size={24}/></div><h3>Your business, understood.</h3><p>Ask about accounts, intent signals, lead pipeline and follow-up workload. Answers are grounded in the data visible to your role.</p><div className="ai-suggestions">{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => sendQuestion(suggestion)} disabled={loading}>{suggestion}</button>)}</div></div>}
          {messages.map((message, index) => <div className={'ai-message-row ' + message.role} key={index}><div className="ai-message-avatar">{message.role === 'assistant' ? <Bot size={16}/> : <UserRound size={16}/>}</div><div className="ai-message-content"><span>{message.role === 'assistant' ? 'COPILOT' : 'YOU'}</span><p>{message.content}</p>{message.context && <small>Based on {message.context.accountCount} accounts and {message.context.leadCount} leads · {periodDays} day period</small>}</div></div>)}
          {loading && <div className="ai-message-row assistant"><div className="ai-message-avatar"><Bot size={16}/></div><div className="ai-thinking"><i/><i/><i/> Analyzing your workspace…</div></div>}
          {error && <div className="ai-inline-error" role="alert">{error}</div>}
        </div>
        <form className="ai-composer" onSubmit={handleSubmit}><textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask MarketPulse about your business…" rows={2} maxLength={2000} disabled={loading}/><button type="submit" disabled={loading || !question.trim()} aria-label="Send question">{loading ? <RefreshCw size={17} className="spin"/> : <Send size={17}/>}</button></form>
        <div className="ai-chat-footnote">AI can make mistakes. Verify important business decisions against your CRM records.</div>
      </div>
    </section>
  );
}
