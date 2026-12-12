import { useEffect, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
const TRACKING_TOKEN_KEY = 'mp_tracking_token';

function removeTokenFromAddressBar() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('mp_token')) return;
  url.searchParams.delete('mp_token');
  window.history.replaceState({}, '', url.pathname + url.search + url.hash);
}

function acceptLinkTokenAfterConsent() {
  const url = new URL(window.location.href);
  const token = url.searchParams.get('mp_token');
  if (token) localStorage.setItem(TRACKING_TOKEN_KEY, token);
  removeTokenFromAddressBar();
}

function visitorIds() {
  let visitorId = localStorage.getItem('mp_visitor_id');
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    localStorage.setItem('mp_visitor_id', visitorId);
  }
  let sessionId = sessionStorage.getItem('mp_session_id');
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem('mp_session_id', sessionId);
  }
  return { visitorId, sessionId };
}

function sendActivity(eventType, pagePath) {
  if (localStorage.getItem('mp_tracking_consent') !== 'accepted') return;
  const trackingToken = localStorage.getItem(TRACKING_TOKEN_KEY);
  // Do not create or send visitor identifiers unless a consented contact link is present.
  if (!trackingToken) return;
  const { visitorId, sessionId } = visitorIds();
  fetch(API_BASE + '/tracking/events', {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': crypto.randomUUID() },
    body: JSON.stringify({
      consent: true,
      ...(trackingToken ? { trackingToken } : {}),
      visitorId,
      sessionId,
      eventType,
      pagePath,
      siteDomain: window.location.hostname
    })
  }).catch(() => {});
}

export default function App() {
  const [consent, setConsent] = useState(() => localStorage.getItem('mp_tracking_consent') === 'accepted');

  useEffect(() => {
    if (!consent) return;
    // A tracked link is not stored or used until the visitor has already accepted consent.
    acceptLinkTokenAfterConsent();
    sendActivity('homepage', '/');
  }, [consent]);

  function acceptTracking() {
    acceptLinkTokenAfterConsent();
    localStorage.setItem('mp_tracking_consent', 'accepted');
    setConsent(true);
  }

  function rejectTracking() {
    localStorage.setItem('mp_tracking_consent', 'rejected');
    localStorage.removeItem(TRACKING_TOKEN_KEY);
    removeTokenFromAddressBar();
    setConsent(false);
  }

  return <main><nav><div className="logo">JewelFlow<span>ERP</span></div><div className="navlinks"><a href="#platform" onClick={() => sendActivity('product', '#platform')}>Platform</a><a href="#features" onClick={() => sendActivity('product', '#features')}>Features</a><a href="#pricing" onClick={() => sendActivity('pricing', '#pricing')}>Pricing</a><a href="#brochure" onClick={() => sendActivity('brochure', '#brochure')}>Brochure</a><a href="#contact" onClick={() => sendActivity('contact', '#contact')}>Contact</a></div><a className="nav-cta" href="#contact" onClick={() => sendActivity('contact', '#contact')}>Book a demo</a></nav>
    <section className="hero"><div className="hero-copy"><span className="eyebrow">JEWELLERY BUSINESS, SIMPLIFIED</span><h1>One platform.<br/><em>Every sparkle</em><br/>in control.</h1><p>Manage inventory, sales, purchases and customer relationships with jewellery ERP software built for the way your business works.</p><a className="primary" href="#features" onClick={() => sendActivity('product', '#features')}>Explore the platform <span>↗</span></a><div className="trust">Designed for retailers, wholesalers and manufacturers.</div></div><div className="hero-art"><div className="art-glow"/><div className="jewel-card"><div className="jewel-gem">✧</div><span>JEWELFLOW INTELLIGENCE</span><strong>Clarity in<br/>every karat.</strong><small>Inventory · Orders · Insights</small></div><div className="float-tag tag-a">Inventory visibility</div><div className="float-tag tag-b">Live business insights</div></div></section>
    <section id="platform" className="strip"><div><strong>01</strong><span>Know your stock</span></div><div><strong>02</strong><span>Manage every order</span></div><div><strong>03</strong><span>Grow with insight</span></div></section>
    <section id="features" className="features"><span className="eyebrow">THE PLATFORM</span><h2>Run your jewellery business<br/>with confidence.</h2><div className="feature-grid"><article><b>01 / INVENTORY</b><h3>Stock that stays in sync.</h3><p>Track pieces, purity, weight and movement across your business.</p></article><article><b>02 / OPERATIONS</b><h3>From order to delivery.</h3><p>Bring purchasing, billing and daily workflows together.</p></article><article><b>03 / INTELLIGENCE</b><h3>See what moves growth.</h3><p>Understand performance and make decisions with clear reporting.</p></article></div></section>
    <section id="pricing" className="pricing"><div><span className="eyebrow">FLEXIBLE FOR YOUR BUSINESS</span><h2>Pricing built around<br/>your operations.</h2><p>Get a tailored walkthrough and a quote based on your locations, workflows and team size.</p></div><a className="primary" href="#contact" onClick={() => sendActivity('pricing', '#pricing')}>Request pricing ↗</a></section>
    <section id="brochure" className="features brochure-section"><span className="eyebrow">PRODUCT BROCHURE</span><h2>A clearer view of your jewellery operations.</h2><p>Explore inventory, order management and business intelligence in one connected workspace.</p><a className="primary" href="#features" onClick={() => sendActivity('brochure', '#brochure')}>Explore the product overview ↗</a></section>
    <section id="contact" className="contact"><div><span className="eyebrow">LET'S TALK</span><h2>See JewelFlow in action.</h2><p>Request a walkthrough of a connected jewellery ERP workflow.</p></div><a className="primary" href="mailto:hello@example.com" onClick={() => sendActivity('contact', '#contact')}>Request a demo ↗</a></section>
    <footer>JewelFlow ERP <span>Illustrative demonstration website for MarketPulse.</span></footer>
    {consent ? null : <aside className="consent-banner"><div><strong>Website activity and contact attribution</strong><p>With your permission, we collect minimal website activity such as pages viewed. If you opened a unique link shared with you, that link may associate your visits with the relevant business contact and account. Tracking starts only after you accept. We do not collect form contents, passwords or payment details.</p><a href="#privacy">Learn more</a></div><div className="consent-actions"><button onClick={rejectTracking} className="consent-reject">Decline</button><button onClick={acceptTracking} className="consent-accept">Accept</button></div></aside>}
  </main>;
}
