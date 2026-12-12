import { useEffect, useState } from 'react';
import { Bot, Send, Sparkles, RefreshCw, ShieldCheck, UserRound } from 'lucide-react';
import { apiRequest } from '../services/api.js';

const suggestions = [
  'Which accounts should my team prioritize this week?',
  'Summarize our lead pipeline and conversion rate.',
  'Where are the biggest follow-up risks?',
  'What does our high-intent account data tell us?'
];
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

export default function AICopilotPage({ token }) {
  const [question, setQuestion] = useState('');
  const [periodDays, setPeriodDays] = useState('30');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [aiStatus, setAiStatus] = useState({ state: 'checking', configured: false, provider: '', model: '', streaming: false });

  useEffect(() => {
    let active = true;
    apiRequest('/ai/status', { token })
      .then((result) => {
        if (active) setAiStatus({ state: 'checked', ...result.data });
      })
      .catch(() => {
        if (active) setAiStatus({ state: 'error', configured: false, provider: '', model: '', streaming: false });
      });
    return () => { active = false; };
  }, [token]);

  async function sendQuestion(value = question) {
    const trimmed = value.trim();
    if (!trimmed || loading) return;
    setQuestion('');
    setError('');
    setLoading(true);
    const assistantIndex = messages.length + 1;
    setMessages((current) => [...current, { role: 'user', content: trimmed }, { role: 'assistant', content: '', streaming: true }]);

    try {
      const response = await fetch(`${API_BASE}/ai/ask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream'
        },
        body: JSON.stringify({ question: trimmed, periodDays: Number(periodDays) })
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error?.message || 'The AI request could not be completed.');
      }
      if (!response.body) throw new Error('Your browser could not read the AI response stream.');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let eventName = 'message';
      let answer = '';
      let completed = false;

      const updateAssistant = (patch) => {
        setMessages((current) => current.map((message, index) =>
          index === assistantIndex ? { ...message, ...patch } : message
        ));
      };
      const handleFrame = (frame) => {
        let dataText = '';
        for (const line of frame.split(/\\r?\\n/)) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataText += line.slice(5).trim();
        }
        if (!dataText) return;
        let payload;
        try { payload = JSON.parse(dataText); } catch { return; }
        if (eventName === 'token') {
          answer += payload.content || '';
          updateAssistant({ content: answer, streaming: true });
        } else if (eventName === 'complete') {
          completed = true;
          updateAssistant({ content: answer, context: payload.context, model: payload.model, streaming: false });
        } else if (eventName === 'stream_error') {
          updateAssistant({ content: answer, streaming: false });
          setError(payload.message || 'The AI stream was interrupted.');
        }
        eventName = 'message';
      };

      while (true) {
        const { value: chunk, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(chunk, { stream: true });
        const frames = buffer.split(/\\r?\\n\\r?\\n/);
        buffer = frames.pop() || '';
        for (const frame of frames) handleFrame(frame);
      }
      buffer += decoder.decode();
      if (buffer.trim()) handleFrame(buffer);
      if (!completed && !answer) throw new Error('The AI service ended without returning an answer.');
      if (!completed && answer) updateAssistant({ streaming: false });
      reader.releaseLock();
    } catch (requestError) {
      setError(requestError.message);
      setMessages((current) => current.map((message, index) =>
        index === assistantIndex && !message.content ? { ...message, content: 'I could not generate an answer. Please try again.', streaming: false } : message
      ));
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
      {aiStatus.configured && <p className="ai-status-note">{aiStatus.provider} · {aiStatus.model} · GPT-OSS reasoning: {aiStatus.reasoningEffort || 'medium'} · Live streaming enabled</p>}
      {aiStatus.state === 'checked' && !aiStatus.configured && <div className="ai-inline-error" role="status">The Groq API key is not configured on the backend. Add AI_API_KEY to Railway backend variables.</div>}
      {aiStatus.state === 'error' && <div className="ai-inline-error" role="status">Could not check AI configuration. The API may be unavailable; try again later.</div>}

      <div className="ai-chat-panel">
        <div className="ai-chat-header"><div className="ai-avatar"><Bot size={19}/></div><div><strong>MarketPulse Copilot</strong><small>Powered by Groq · GPT-OSS 120B</small></div><span className={'ai-online ' + (aiStatus.configured ? 'is-configured' : 'is-unavailable')}><i/>{aiStatus.state === 'checking' ? 'Checking' : aiStatus.configured ? 'Groq configured' : 'Not configured'}</span></div>
        <div className="ai-chat-body" aria-live="polite">
          {messages.length === 0 && <div className="ai-welcome"><div className="ai-welcome-icon"><Sparkles size={24}/></div><h3>Your business, understood.</h3><p>Ask about accounts, intent signals, lead pipeline and follow-up workload. Answers are grounded in the data visible to your role.</p><div className="ai-suggestions">{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => sendQuestion(suggestion)} disabled={loading}>{suggestion}</button>)}</div></div>}
          {messages.map((message, index) => <div className={'ai-message-row ' + message.role} key={index}><div className="ai-message-avatar">{message.role === 'assistant' ? <Bot size={16}/> : <UserRound size={16}/>}</div><div className="ai-message-content"><span>{message.role === 'assistant' ? 'COPILOT' : 'YOU'}</span><p>{message.content || (message.streaming ? 'Thinking…' : '')}</p>{message.context && <small>Based on {message.context.accountCount} accounts and {message.context.leadCount} leads · {message.context.reportingPeriodDays} day period</small>}{message.model && <small className="ai-model-note">{message.model} · Groq</small>}</div></div>)}
          {loading && <div className="ai-message-row assistant"><div className="ai-message-avatar"><Bot size={16}/></div><div className="ai-thinking"><i/><i/><i/> Generating response…</div></div>}
          {error && <div className="ai-inline-error" role="alert">{error}</div>}
        </div>
        <form className="ai-composer" onSubmit={handleSubmit}><textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask MarketPulse about your business…" rows={2} maxLength={2000} disabled={loading}/><button type="submit" disabled={loading || !question.trim()} aria-label="Send question">{loading ? <RefreshCw size={17} className="spin"/> : <Send size={17}/>}</button></form>
        <div className="ai-chat-footnote">AI can make mistakes. Verify important business decisions against your CRM records.</div>
      </div>
    </section>
  );
}
