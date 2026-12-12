import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { once } from 'node:events';

const sourceUri = process.env.TEST_MONGODB_URI;
const sourceDatabase = sourceUri ? new URL(sourceUri).pathname.replace(/^\//, '') : '';
const TRACKING_TOKEN = 'integration-contact-token-12345678901234567890';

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
    'https://outside.example'
  ].join(',');

  const mongooseModule = await import('mongoose');
  const mongoose = mongooseModule.default;
  const { app } = await import('../../src/app.js');
  const { User } = await import('../../src/modules/users/user.model.js');
  const { Session } = await import('../../src/modules/auth/session.model.js');
  const { Company } = await import('../../src/modules/companies/company.model.js');
  const { Contact } = await import('../../src/modules/contacts/contact.model.js');
  const { hashTrackingToken } = await import('../../src/modules/contacts/tracking-token.js');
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

  async function createTrackedContact(company, token = TRACKING_TOKEN, firstName = 'Asha') {
    return Contact.create({
      companyId: company._id,
      firstName,
      email: `${firstName.toLowerCase()}@example.com`,
      trackingTokenHash: hashTrackingToken(token),
      trackingTokenCreatedAt: new Date(),
      trackingTokenRevokedAt: null
    });
  }

  function trackingPayload({
    visitorId, sessionId, eventType, trackingToken = TRACKING_TOKEN,
    siteDomain = 'acme.example', consent = true, pagePath = '/'
  }) {
    return {
      consent,
      ...(trackingToken ? { trackingToken } : {}),
      visitorId,
      sessionId,
      eventType,
      siteDomain,
      pagePath
    };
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

  test('events without a contact token stay anonymous and do not change intent', async () => {
    const result = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://acme.example',
      idempotencyKey: 'anonymous-homepage-event',
      body: trackingPayload({
        visitorId: '123e4567-e89b-42d3-a456-426614174000',
        sessionId: '123e4567-e89b-42d3-a456-426614174001',
        eventType: 'homepage',
        trackingToken: null
      })
    });
    assert.equal(result.response.status, 202);
    assert.equal(result.data.data.anonymous, true);
    assert.equal(result.data.data.accepted, false);
    assert.equal(await Activity.countDocuments(), 0);
  });

  test('the contact token resolves the correct account, persists once, and protects idempotency', async () => {
    const owner = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Account Owner', email: 'owner@example.com'
    });
    const company = await Company.create({
      name: 'Acme Systems',
      domain: 'acme.example',
      ownerId: owner.user._id
    });
    const contact = await createTrackedContact(company);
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
    assert.equal(first.data.data.contactId, contact._id.toString());
    assert.equal(first.data.data.pointsAdded, 5);
    assert.equal(first.data.data.intentScore, 5);
    assert.equal(first.data.data.intentBand, 'Low');

    const stored = await Activity.findOne({ idempotencyKey: 'acme-homepage-001' });
    assert.ok(stored);
    assert.equal(stored.companyId.toString(), company._id.toString());
    assert.equal(stored.contactId.toString(), contact._id.toString());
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

  test('tokens cannot attribute visits to another account and revoked tokens stop working', async () => {
    const owner = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Account Owner', email: 'multi-account-owner@example.com'
    });
    const companyA = await Company.create({ name: 'Account A', domain: 'acme.example', ownerId: owner.user._id });
    const companyB = await Company.create({ name: 'Account B', domain: 'outside.example', ownerId: owner.user._id });
    const contactA = await createTrackedContact(companyA, 'contact-a-token-12345678901234567890', 'Asha');
    const contactB = await createTrackedContact(companyB, 'contact-b-token-12345678901234567890', 'Ben');

    const wrongOrigin = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://outside.example',
      idempotencyKey: 'wrong-account-origin',
      body: trackingPayload({
        trackingToken: 'contact-a-token-12345678901234567890',
        visitorId: '123e4567-e89b-42d3-a456-426614174010',
        sessionId: '123e4567-e89b-42d3-a456-426614174011',
        eventType: 'pricing',
        siteDomain: 'outside.example'
      })
    });
    assert.equal(wrongOrigin.response.status, 403);
    assert.equal(await Activity.countDocuments(), 0);

    const validB = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://outside.example',
      idempotencyKey: 'valid-account-b',
      body: trackingPayload({
        trackingToken: 'contact-b-token-12345678901234567890',
        visitorId: '123e4567-e89b-42d3-a456-426614174012',
        sessionId: '123e4567-e89b-42d3-a456-426614174013',
        eventType: 'product',
        siteDomain: 'outside.example'
      })
    });
    assert.equal(validB.response.status, 202);
    const activityB = await Activity.findOne({ idempotencyKey: 'valid-account-b' });
    assert.equal(activityB.companyId.toString(), companyB._id.toString());
    assert.equal(activityB.contactId.toString(), contactB._id.toString());
    assert.notEqual(activityB.contactId.toString(), contactA._id.toString());

    contactB.trackingTokenHash = undefined;
    contactB.trackingTokenRevokedAt = new Date();
    await contactB.save();
    const revoked = await request('/api/v1/tracking/events', {
      method: 'POST',
      origin: 'https://outside.example',
      idempotencyKey: 'revoked-token-event',
      body: trackingPayload({
        trackingToken: 'contact-b-token-12345678901234567890',
        visitorId: '123e4567-e89b-42d3-a456-426614174014',
        sessionId: '123e4567-e89b-42d3-a456-426614174015',
        eventType: 'pricing',
        siteDomain: 'outside.example'
      })
    });
    assert.equal(revoked.response.status, 404);
    assert.equal(revoked.data.error.code, 'INVALID_TRACKING_TOKEN');
    assert.equal(await Activity.countDocuments(), 1);
  });

  test('repeat visits add one contact-specific repeat-visit bonus', async () => {
    const owner = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Account Owner', email: 'repeat-owner@example.com'
    });
    const company = await Company.create({
      name: 'Repeat Visitor Account',
      domain: 'acme.example',
      ownerId: owner.user._id
    });
    const contact = await createTrackedContact(company);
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
    assert.equal(await Activity.countDocuments({ companyId: company._id, contactId: contact._id }), 3);
    assert.equal(await Activity.countDocuments({ companyId: company._id, contactId: contact._id, eventType: 'repeat_visit' }), 1);
    assert.equal(await IntentSnapshot.countDocuments({ companyId: company._id }), 2);
  });

  test('activity timeline remains restricted to the owner team and hidden from unrelated representatives', async () => {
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
      contactId: (await createTrackedContact(teamCompany, 'team-contact-token-12345678901234567890'))._id,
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
      contactId: (await createTrackedContact(outsideCompany, 'outside-contact-token-12345678901234567890', 'Zoe'))._id,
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
