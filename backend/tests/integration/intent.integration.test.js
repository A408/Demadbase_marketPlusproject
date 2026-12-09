import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { once } from 'node:events';

const sourceUri = process.env.TEST_MONGODB_URI;
const sourceDatabase = sourceUri ? new URL(sourceUri).pathname.replace(/^\//, '') : '';

if (!sourceUri) {
  test('intent integration suite requires TEST_MONGODB_URI', {
    skip: 'Set TEST_MONGODB_URI to the disposable MongoDB 7 test URI.'
  }, () => {});
} else if (sourceDatabase !== 'marketpulse_test') {
  throw new Error('TEST_MONGODB_URI must point to the disposable marketpulse_test database.');
} else {
  const databaseUrl = new URL(sourceUri);
  databaseUrl.pathname = '/marketpulse_intent_test';
  const mongoUri = databaseUrl.toString();

  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongoUri;
  process.env.JWT_ACCESS_SECRET = 'marketpulse-integration-test-secret-32-characters-minimum';

  const mongooseModule = await import('mongoose');
  const mongoose = mongooseModule.default;
  const { app } = await import('../../src/app.js');
  const { User } = await import('../../src/modules/users/user.model.js');
  const { Session } = await import('../../src/modules/auth/session.model.js');
  const { Company } = await import('../../src/modules/companies/company.model.js');
  const { IntentSnapshot } = await import('../../src/modules/intent/intent-snapshot.model.js');
  let server;
  let baseUrl;

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([User.init(), Session.init(), Company.init(), IntentSnapshot.init()]);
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
        IntentSnapshot.deleteMany({}),
        Company.deleteMany({}),
        Session.deleteMany({}),
        User.deleteMany({})
      ]);
      await mongoose.disconnect();
    }
  });

  beforeEach(async () => {
    await Promise.all([
      IntentSnapshot.deleteMany({}),
      Company.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({})
    ]);
  });

  async function request(path, { method = 'GET', token, body } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {})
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

  const breakdown = {
    homepage: { count: 1, points: 5 },
    product: { count: 1, points: 10 },
    pricing: { count: 2, points: 40 },
    brochure: { count: 1, points: 15 },
    contact: { count: 0, points: 0 },
    repeat_visit: { count: 1, points: 10 }
  };

  test('Admin receives the persisted intent score, latest breakdown and history', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const company = await Company.create({
      name: 'High Intent Account',
      ownerId: admin.user._id,
      intentScore: 80,
      intentBand: 'High'
    });
    const snapshot = await IntentSnapshot.create({
      companyId: company._id,
      fingerprint: 'homepage:1|product:1|pricing:2|brochure:1|contact:0|repeat_visit:1',
      score: 80,
      band: 'High',
      breakdown
    });

    const result = await request(`/api/v1/intent/companies/${company._id}`, { token: admin.token });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.data.company.name, 'High Intent Account');
    assert.equal(result.data.data.score, 80);
    assert.equal(result.data.data.band, 'High');
    assert.deepEqual(result.data.data.breakdown.pricing, { count: 2, points: 40 });
    assert.equal(result.data.data.history.length, 1);
    assert.equal(result.data.data.history[0]._id, snapshot._id.toString());
  });

  test('Sales Representative cannot read intent data for another owner company', async () => {
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Assigned Rep', email: 'rep@example.com'
    });
    const other = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Other Rep', email: 'other@example.com'
    });
    const company = await Company.create({
      name: 'Private Intent Account', ownerId: other.user._id, intentScore: 70, intentBand: 'High'
    });

    const result = await request(`/api/v1/intent/companies/${company._id}`, { token: representative.token });
    assert.equal(result.response.status, 404);
    assert.equal(result.data.error.code, 'COMPANY_NOT_FOUND');
  });

  test('Sales Manager can read a direct report company intent but not an outside company', async () => {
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
      name: 'Team Intent Account', ownerId: representative.user._id, intentScore: 45, intentBand: 'Medium'
    });
    const outsideCompany = await Company.create({
      name: 'Outside Intent Account', ownerId: outsider.user._id, intentScore: 90, intentBand: 'High'
    });
    await IntentSnapshot.create({
      companyId: teamCompany._id,
      fingerprint: 'homepage:1|product:1|pricing:1|brochure:0|contact:0|repeat_visit:0',
      score: 45,
      band: 'Medium',
      breakdown
    });

    const visible = await request(`/api/v1/intent/companies/${teamCompany._id}`, { token: manager.token });
    assert.equal(visible.response.status, 200);
    assert.equal(visible.data.data.score, 45);

    const hidden = await request(`/api/v1/intent/companies/${outsideCompany._id}`, { token: manager.token });
    assert.equal(hidden.response.status, 404);
    assert.equal(hidden.data.error.code, 'COMPANY_NOT_FOUND');
  });

  test('Marketing Manager can read intent data across Sales ownership boundaries', async () => {
    const marketing = await createAuthenticatedUser({
      role: 'Marketing Manager', name: 'Marketing Manager', email: 'marketing@example.com'
    });
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Sales Rep', email: 'sales@example.com'
    });
    const company = await Company.create({
      name: 'Marketing Target Account',
      ownerId: representative.user._id,
      intentScore: 72,
      intentBand: 'High'
    });

    const result = await request(`/api/v1/intent/companies/${company._id}`, { token: marketing.token });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.data.score, 72);
    assert.equal(result.data.data.band, 'High');
  });

  test('intent endpoint rejects malformed company ids', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const result = await request('/api/v1/intent/companies/not-an-object-id', { token: admin.token });
    assert.equal(result.response.status, 400);
    assert.equal(result.data.error.code, 'INVALID_COMPANY_ID');
  });
}
