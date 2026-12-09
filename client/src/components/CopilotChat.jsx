import { useState } from 'react';
import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../services/api.js';
const starters = ['What should I focus on today?', 'How can I improve my open pipeline?', 'Which accounts need attention?'];

export default function CopilotChat({ token }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function sendMessage(value = input) {
    const message = value.trim();
    if (!message || sending) return;
    const history = messages.slice(-8).map(({ role, content }) => ({ role, content }));
    setMessages((current) => [...current, { role: 'user', content: message }]);
    setInput('');
    setSending(true);
    setError('');
    try {
      const result = await apiRequest('/copilot/chat', { token, method: 'POST', body: JSON.stringify({ message, history }) });
      setMessages((current) => [...current, { role: 'assistant', content: result.data.reply }]);
    } catch (requestError) { setError(requestError.message); }
    finally { setSending(false); }
  }

  return <div className="copilot-root">
    {open && <section className="copilot-panel" aria-label="MarketPulse Copilot">
      <header className="copilot-header">
        <div className="copilot-avatar"><Sparkles size={17}/></div>
        <div><strong>MarketPulse Copilot</strong><small>Sales operations assistant</small></div>
        <button type="button" className="copilot-close" onClick={() => setOpen(false)} aria-label="Close assistant"><X size={18}/></button>
      </header>
      <div className="copilot-messages" aria-live="polite">
        {messages.length === 0 && <div className="copilot-welcome">
          <span className="copilot-eyebrow">YOUR WORKSPACE, MADE CLEARER</span>
          <h3>What would you like to work on?</h3>
          <p>Ask about your pipeline, account priorities or follow-up workload. Answers use the records you are allowed to see.</p>
          <div className="copilot-starters">{starters.map((item) => <button type="button" key={item} onClick={() => sendMessage(item)} disabled={sending}>{item}</button>)}</div>
        </div>}
        {messages.map((item, index) => <div className={'copilot-message ' + item.role} key={index}>
          <span>{item.role === 'assistant' ? 'MP' : 'You'}</span><p>{item.content}</p>
        </div>)}
        {sending && <div className="copilot-typing"><span/><span/><span/> Reviewing your workspace…</div>}
        {error && <div className="copilot-error" role="alert">{error}</div>}
      </div>
      <form className="copilot-composer" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
        <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask about your pipeline…" maxLength={1000} aria-label="Message MarketPulse Copilot"/>
        <button type="submit" disabled={!input.trim() || sending} aria-label="Send message"><Send size={16}/></button>
      </form>
      <p className="copilot-privacy">Uses role-scoped workspace totals. No contact details are sent to the AI provider.</p>
    </section>}
    <button type="button" className="copilot-launcher" onClick={() => setOpen((value) => !value)} aria-label={open ? 'Close MarketPulse Copilot' : 'Open MarketPulse Copilot'}>
      {open ? <X size={20}/> : <><Sparkles size={17}/><span>Ask Copilot</span><MessageCircle size={17}/></>}
    </button>
  </div>;
}
