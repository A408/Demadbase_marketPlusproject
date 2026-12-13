import { useState } from 'react';
import { Check, Clipboard, Code2, ShieldCheck, Globe, Link2, AlertTriangle } from 'lucide-react';

const snippet = `<!-- MarketPulse consent-aware tracking -->
<script>
(function () {
  var API = 'https://YOUR-MARKETPULSE-API/api/v1';
  var TOKEN_KEY = 'mp_tracking_token';
  var consented = false;

  function getIds() {
    var visitor = localStorage.getItem('mp_visitor_id');
    if (!visitor) { visitor = crypto.randomUUID(); localStorage.setItem('mp_visitor_id', visitor); }
    var session = sessionStorage.getItem('mp_session_id');
    if (!session) { session = crypto.randomUUID(); sessionStorage.setItem('mp_session_id', session); }
    return { visitorId: visitor, sessionId: session };
  }

  function cleanUrl() {
    var url = new URL(location.href);
    if (url.searchParams.has('mp_token')) {
      url.searchParams.delete('mp_token');
      history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  }

  function track(eventType, pagePath) {
    if (!consented) return;
    var token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    var ids = getIds();
    fetch(API + '/tracking/events', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({
        consent: true, trackingToken: token,
        visitorId: ids.visitorId, sessionId: ids.sessionId,
        eventType: eventType, pagePath: pagePath || location.pathname,
        siteDomain: location.hostname
      })
    }).catch(function () {});
  }

  window.MarketPulseTracking = {
    grantConsent: function () {
      if (consented) return;
      consented = true;
      var url = new URL(location.href);
      var token = url.searchParams.get('mp_token');
      if (token) localStorage.setItem(TOKEN_KEY, token);
      cleanUrl();
      track('homepage', location.pathname);
    },
    revokeConsent: function () {
      consented = false;
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem('mp_visitor_id');
      sessionStorage.removeItem('mp_session_id');
      cleanUrl();
    },
    track: track
  };
})();
</script>

<!-- Call this ONLY after your cookie/consent manager records visitor approval:
<script>window.MarketPulseTracking.grantConsent();</script>
-->
`;

export default function TrackingSetupPage() {
  const [copied, setCopied] = useState(false);
  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return <section className="data-page">
    <div className="page-heading"><div><span className="page-kicker">WEBSITE INTEGRATION</span><h2>Tracking installation</h2><p>Connect your website to MarketPulse with consent-first contact attribution.</p></div><span className="tracking-setup-icon"><Code2 size={22}/></span></div>
    <div className="tracking-setup-notice"><ShieldCheck size={19}/><div><strong>Consent is required before tracking starts</strong><p>Install the script, then call grantConsent only from your existing cookie or privacy manager after the visitor accepts. Do not call it on page load by default.</p></div></div>
    <div className="tracking-setup-grid">
      <article className="tracking-setup-card"><span className="tracking-setup-step">01</span><Globe size={20}/><h3>Register your website</h3><p>Set the exact website origin in the backend CORS_ORIGINS environment variable and add the matching company domain in MarketPulse.</p></article>
      <article className="tracking-setup-card"><span className="tracking-setup-step">02</span><Link2 size={20}/><h3>Create a contact link</h3><p>Open a contact record, generate its unique tracking link and share it directly with that contact. The company must have a registered website domain.</p></article>
      <article className="tracking-setup-card"><span className="tracking-setup-step">03</span><ShieldCheck size={20}/><h3>Connect your consent manager</h3><p>Call MarketPulseTracking.grantConsent() only after the visitor accepts your website's consent notice. Call revokeConsent() when they withdraw consent.</p></article>
    </div>
    <article className="tracking-code-card"><div className="tracking-code-heading"><div><span className="page-kicker">COPY-PASTE INSTALLATION</span><h3>Website tracking snippet</h3><p>Replace the API URL with your deployed backend URL, then add the script to your site's shared footer or tag manager.</p></div><button className="primary-action" onClick={copySnippet}>{copied ? <Check size={15}/> : <Clipboard size={15}/>} {copied ? 'Copied' : 'Copy snippet'}</button></div><pre className="tracking-code"><code>{snippet}</code></pre></article>
    <div className="tracking-setup-warning"><AlertTriangle size={17}/><p><strong>Important:</strong> This snippet records only allowlisted event types (homepage, product, pricing, brochure, contact) and only when a contact token is present. Never send form fields, passwords, payment data or other sensitive information. A shared link identifies the contact token, not necessarily the person physically using it.</p></div>
  </section>;
}
