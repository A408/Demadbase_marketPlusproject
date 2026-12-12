import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { once } from 'node:events';

const sourceUri = process.env.TEST_MONGODB_URI;
const sourceDatabase = sourceUri ? new URL(sourceUri).pathname.replace(/^\//, '') : '';

if (!sourceUri) {
  test('activity integration suite requires TEST_MONGODB_URI', {
    skip: 'Set TEST_MONGODB_URI to the disposable MongoDB 7 test URI.'
  }, () => {});
} else if (sourceDatabase !== 'marketpulse_test') {
  throw new Error('TEST_MONGODB_URI must point to the disposable marketpulse_test database.');
} else {
  const databaseUrl = new URL(sourceUri);
  databaseUrl.pathname = '/marketpulse_activities_test';
  const mongoUri = databaseUrl.toString();

  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongoUri;
  process.env.JWT_ACCESS_SECRET = 'marketpulse-integration-test-secret-32-characters-minimum';
  process.env.CORS_ORIGINS = [
    'http://localhost:5173',
    'http://localhost:5174',
    'https://acme.example',
    'https://www.acme.example',
    'https://unknown.example'
  ].join(',');

  const mongooseModule = await import('mongoose');
  const mongoose = mongooseModule.default;
  const { app } = await import('../../src/app.js');
  const { User } = await import('../../src/modules/users/user.model.js');
  const { Session } = await import('../../src/modules/auth/session.model.js');
  const { Company } = await import('../../src/modules/companies/company.model.js');
  const { Contact } = await import('../../src/modules/contacts/contact.model.js');
  const { hashTrackingToken } = await import('../../src/modules/contacts/tracking-token.js');
  const { Contact } = await import('../../src/modules/contacts/contact.model.js');
  const { Activity } = await import('../../src/modules/activities/activity.model.js');
  const { IntentSnapshot } = await import('../../src/modules/intent/intent-snapshot.model.js');
  const { Notification } = await import('../../src/modules/notifications/notification.model.js');
  let server;
  let baseUrl;

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([
      User.init(), Session.init(), Company.init(), Contact.init(), Activity.init(),
      IntentSnapshot.init(), Notification.init()
    ]);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Notification.deleteMany({}),
        IntentSnapshot.deleteMany({}),
        Activity.deleteMany({}),
        Contact.deleteMany({}),
        Company.deleteMany({}),
        Session.deleteMany({}),
        User.deleteMany({})
      ]);
      await mongoose.disconnect();
    }
  });

  beforeEach(async () => {
    await Promise.all([
      Notification.deleteMany({}),
      IntentSnapshot.deleteMany({}),
      Activity.deleteMany({}),
      Contact.deleteMany({}),
      Company.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({})
    ]);
  });

  async function request(path, { method = 'GET', token, body, origin, idempotencyKey } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(origin ? { origin } : {}),
        ...(idempotencyKey ? { 'x-idempotency-key': idempotencyKey } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const data = await response.json().catch(() => null);
    return { response, data };
  }

  async function createAuthenticatedUser({ role, name, email, managerId } = {}) {
    await User.create({
      name,
      email,
      role,
      managerId: managerId || null,
      active: true,
      passwordHash: await bcrypt.hash('integration-password', 4)
    });
    const login = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email, password: 'integration-password' }
    });
    assert.equal(login.response.status, 200, `expected ${email} to authenticate`);
    const user = await User.findOne({ email });
    return { user, token: login.data.data.accessToken };
  }

  function trackingPayload({ visitorId, sessionId, eventType, siteDomain = 'acme.example', consent = true, pagePath = '/' }) {
    return { consent, visitorId, sessionId, eventType, siteDomain, pagePath };
  }

  test('tracking rejects events without explicit visitor consent', async () => {
    const result = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://acme.example',
      idempotencyKey: 'consent-missing-event',
      body: trackingPayload({
        visitorId: '123e4567-e89b-42d3-a456-426614174000',
        sessionId: '123e4567-e89b-42d3-a456-426614174001',
        eventType: 'homepage',
        consent: false
      })
    });

    assert.equal(result.response.status, 400);
    assert.equal(result.data.error.code, 'VALIDATION_ERROR');
    assert.equal(await Activity.countDocuments(), 0);
  });

  test('registered Origin domain is resolved, events persist once, and idempotency reuse is checked', async () => {
    const owner = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Account Owner', email: 'owner@example.com'
    });
    const company = await Company.create({
      name: 'Acme Systems',
      domain: 'acme.example',
      ownerId: owner.user._id
    });
    const visitorId = '123e4567-e89b-42d3-a456-426614174000';
    const sessionId = '123e4567-e89b-42d3-a456-426614174001';
    const payload = trackingPayload({ visitorId, sessionId, eventType: 'homepage' });

    const first = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://www.acme.example',
      idempotencyKey: 'acme-homepage-001',
      body: payload
    });
    assert.equal(first.response.status, 202);
    assert.equal(first.data.data.duplicate, false);
    assert.equal(first.data.data.pointsAdded, 5);
    assert.equal(first.data.data.intentScore, 5);
    assert.equal(first.data.data.intentBand, 'Low');

    const stored = await Activity.findOne({ idempotencyKey: 'acme-homepage-001' });
    assert.ok(stored);
    assert.equal(stored.companyId.toString(), company._id.toString());
    assert.equal(stored.siteDomain, 'acme.example');
    assert.equal(stored.points, 5);

    const duplicate = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://www.acme.example',
      idempotencyKey: 'acme-homepage-001',
      body: payload
    });
    assert.equal(duplicate.response.status, 202);
    assert.equal(duplicate.data.data.duplicate, true);
    assert.equal(duplicate.data.data.pointsAdded, 0);
    assert.equal(await Activity.countDocuments({ idempotencyKey: 'acme-homepage-001' }), 1);
    assert.equal((await Company.findById(company._id)).intentScore, 5);

    const reused = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://www.acme.example',
      idempotencyKey: 'acme-homepage-001',
      body: trackingPayload({ visitorId, sessionId, eventType: 'pricing' })
    });
    assert.equal(reused.response.status, 409);
    assert.equal(reused.data.error.code, 'IDEMPOTENCY_KEY_REUSED');
    assert.equal(await Activity.countDocuments(), 1);
  });

  test('repeat visits in a new session add one repeat-visit bonus to the intent score', async () => {
    const owner = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Account Owner', email: 'owner@example.com'
    });
    const company = await Company.create({
      name: 'Repeat Visitor Account',
      domain: 'acme.example',
      ownerId: owner.user._id
    });
    const visitorId = '123e4567-e89b-42d3-a456-426614174010';
    const firstSession = '123e4567-e89b-42d3-a456-426614174011';
    const secondSession = '123e4567-e89b-42d3-a456-426614174012';

    const first = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://acme.example',
      idempotencyKey: 'repeat-session-one',
      body: trackingPayload({ visitorId, sessionId: firstSession, eventType: 'homepage' })
    });
    assert.equal(first.response.status, 202);
    assert.equal(first.data.data.intentScore, 5);

    const second = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://acme.example',
      idempotencyKey: 'repeat-session-two',
      body: trackingPayload({ visitorId, sessionId: secondSession, eventType: 'product', pagePath: '/products' })
    });
    assert.equal(second.response.status, 202);
    assert.equal(second.data.data.pointsAdded, 20);
    assert.equal(second.data.data.intentScore, 25);
    assert.equal(second.data.data.breakdown.product.count, 1);
    assert.equal(second.data.data.breakdown.repeat_visit.count, 1);
    assert.equal(await Activity.countDocuments({ companyId: company._id }), 3);
    assert.equal(await Activity.countDocuments({ companyId: company._id, eventType: 'repeat_visit' }), 1);
    assert.equal(await IntentSnapshot.countDocuments({ companyId: company._id }), 2);
  });

  test('tracking rejects mismatched and unregistered website domains', async () => {
    const owner = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    await Company.create({ name: 'Registered Account', domain: 'acme.example', ownerId: owner.user._id });

    const mismatch = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://acme.example',
      idempotencyKey: 'domain-mismatch-event',
      body: trackingPayload({
        visitorId: '123e4567-e89b-42d3-a456-426614174020',
        sessionId: '123e4567-e89b-42d3-a456-426614174021',
        eventType: 'pricing',
        siteDomain: 'other.example'
      })
    });
    assert.equal(mismatch.response.status, 403);
    assert.equal(mismatch.data.error.code, 'TRACKING_DOMAIN_MISMATCH');

    const unknown = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://unknown.example',
      idempotencyKey: 'unknown-domain-event',
      body: trackingPayload({
        visitorId: '123e4567-e89b-42d3-a456-426614174030',
        sessionId: '123e4567-e89b-42d3-a456-426614174031',
        eventType: 'product',
        siteDomain: 'unknown.example'
      })
    });
    assert.equal(unknown.response.status, 404);
    assert.equal(unknown.data.error.code, 'TRACKING_DOMAIN_NOT_REGISTERED');
    assert.equal(await Activity.countDocuments(), 0);
  });

  test('activity timeline is visible to the owner team but hidden from unrelated representatives', async () => {
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Team Manager', email: 'manager@example.com'
    });
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Team Rep', email: 'rep@example.com', managerId: manager.user._id
    });
    const outsider = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Other Rep', email: 'other@example.com'
    });
    const teamCompany = await Company.create({
      name: 'Team Account', domain: 'acme.example', ownerId: representative.user._id
    });
    const outsideCompany = await Company.create({
      name: 'Outside Account', domain: 'outside.example', ownerId: outsider.user._id
    });
    await Activity.create({
      companyId: teamCompany._id,
      siteDomain: 'acme.example',
      visitorId: '123e4567-e89b-42d3-a456-426614174040',
      sessionId: '123e4567-e89b-42d3-a456-426614174041',
      eventType: 'pricing',
      pagePath: '/pricing',
      points: 20,
      idempotencyKey: 'team-timeline-event'
    });
    await Activity.create({
      companyId: outsideCompany._id,
      siteDomain: 'outside.example',
      visitorId: '123e4567-e89b-42d3-a456-426614174050',
      sessionId: '123e4567-e89b-42d3-a456-426614174051',
      eventType: 'homepage',
      pagePath: '/',
      points: 5,
      idempotencyKey: 'outside-timeline-event'
    });

    const visible = await request(`/api/v1/tracking/companies/${teamCompany._id}`, { token: manager.token });
    assert.equal(visible.response.status, 200);
    assert.equal(visible.data.data.length, 1);
    assert.equal(visible.data.data[0].eventType, 'pricing');
    assert.equal(visible.data.meta.company.name, 'Team Account');

    const hidden = await request(`/api/v1/tracking/companies/${outsideCompany._id}`, { token: manager.token });
    assert.equal(hidden.response.status, 404);
    assert.equal(hidden.data.error.code, 'COMPANY_NOT_FOUND');
  });
}
