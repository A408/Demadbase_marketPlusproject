import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { once } from 'node:events';

const sourceUri = process.env.TEST_MONGODB_URI;
const sourceDatabase = sourceUri ? new URL(sourceUri).pathname.replace(/^\//, '') : '';

if (!sourceUri) {
  test('contact integration suite requires TEST_MONGODB_URI', {
    skip: 'Set TEST_MONGODB_URI to the disposable MongoDB 7 test URI.'
  }, () => {});
} else if (sourceDatabase !== 'marketpulse_test') {
  throw new Error('TEST_MONGODB_URI must point to the disposable marketpulse_test database.');
} else {
  const databaseUrl = new URL(sourceUri);
  databaseUrl.pathname = '/marketpulse_contacts_test';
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
  const { Contact } = await import('../../src/modules/contacts/contact.model.js');
  const { hashTrackingToken } = await import('../../src/modules/contacts/tracking-token.js');
  const { Lead } = await import('../../src/modules/leads/lead.model.js');
  let server;
  let baseUrl;

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([User.init(), Session.init(), Company.init(), Contact.init(), Lead.init()]);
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
        Lead.deleteMany({}),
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
      Lead.deleteMany({}),
      Contact.deleteMany({}),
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

  test('Sales Representative cannot create a contact for an outside company', async () => {
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Assigned Rep', email: 'rep@example.com'
    });
    const other = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Other Rep', email: 'other@example.com'
    });
    const company = await Company.create({ name: 'Other Rep Account', ownerId: other.user._id });

    const result = await request('/api/v1/contacts', {
      method: 'POST',
      token: representative.token,
      body: { companyId: company._id.toString(), firstName: 'Asha', email: 'asha@example.com' }
    });
    assert.equal(result.response.status, 404);
    assert.equal(result.data.error.code, 'COMPANY_NOT_FOUND');
    assert.equal(await Contact.countDocuments(), 0);
  });

  test('Sales Manager sees contacts belonging only to the manager and direct reports', async () => {
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Team Manager', email: 'manager@example.com'
    });
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Team Rep', email: 'rep@example.com', managerId: manager.user._id
    });
    const outsider = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Other Rep', email: 'other@example.com'
    });
    const companies = await Company.create([
      { name: 'Manager Account', ownerId: manager.user._id },
      { name: 'Team Account', ownerId: representative.user._id },
      { name: 'Outside Account', ownerId: outsider.user._id }
    ]);
    await Contact.create([
      { companyId: companies[0]._id, firstName: 'Manager Contact' },
      { companyId: companies[1]._id, firstName: 'Team Contact' },
      { companyId: companies[2]._id, firstName: 'Outside Contact' }
    ]);

    const result = await request('/api/v1/contacts', { token: manager.token });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.meta.total, 2);
    assert.deepEqual(
      new Set(result.data.data.map((contact) => contact.firstName)),
      new Set(['Manager Contact', 'Team Contact'])
    );

    const outsideFilter = await request(`/api/v1/contacts?companyId=${companies[2]._id}`, { token: manager.token });
    assert.equal(outsideFilter.response.status, 404);
    assert.equal(outsideFilter.data.error.code, 'COMPANY_NOT_FOUND');
  });

  test('contact creation rejects duplicate email within the same company', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const company = await Company.create({ name: 'Contact Account', ownerId: admin.user._id });

    const first = await request('/api/v1/contacts', {
      method: 'POST',
      token: admin.token,
      body: { companyId: company._id.toString(), firstName: 'Asha', email: 'asha@example.com' }
    });
    assert.equal(first.response.status, 201);

    const duplicate = await request('/api/v1/contacts', {
      method: 'POST',
      token: admin.token,
      body: { companyId: company._id.toString(), firstName: 'Another Asha', email: 'ASHA@example.com' }
    });
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.data.error.code, 'DUPLICATE_CONTACT_EMAIL');
    assert.equal(await Contact.countDocuments({ companyId: company._id }), 1);
  });

  test('contact detail includes linked leads and deletion is blocked until the lead link is removed', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const company = await Company.create({ name: 'Lead Account', ownerId: admin.user._id });
    const contact = await Contact.create({
      companyId: company._id,
      firstName: 'Asha',
      lastName: 'Shah',
      email: 'asha@example.com'
    });
    const lead = await Lead.create({
      companyId: company._id,
      contactId: contact._id,
      ownerId: admin.user._id,
      notes: 'Integration test lead'
    });

    const detail = await request(`/api/v1/contacts/${contact._id}`, { token: admin.token });
    assert.equal(detail.response.status, 200);
    assert.equal(detail.data.data.contact.firstName, 'Asha');
    assert.equal(detail.data.data.leads.length, 1);
    assert.equal(detail.data.data.leads[0]._id, lead._id.toString());
    assert.deepEqual(detail.data.data.summary, { leads: 1 });

    const blocked = await request(`/api/v1/contacts/${contact._id}`, {
      method: 'DELETE',
      token: admin.token
    });
    assert.equal(blocked.response.status, 409);
    assert.equal(blocked.data.error.code, 'CONTACT_HAS_LEADS');

    await Lead.updateOne({ _id: lead._id }, { $set: { contactId: null } });
    const deleted = await request(`/api/v1/contacts/${contact._id}`, {
      method: 'DELETE',
      token: admin.token
    });
    assert.equal(deleted.response.status, 204);
    assert.equal(await Contact.exists({ _id: contact._id }), null);
  });
  test('contact tracking links are one-time secrets and can be revoked', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'tracking-admin@example.com'
    });
    const company = await Company.create({ name: 'Tracked Account', domain: 'tracked.example', ownerId: admin.user._id });
    const contact = await Contact.create({ companyId: company._id, firstName: 'Riya' });

    const generated = await request(`/api/v1/contacts/${contact._id}/tracking-token`, {
      method: 'POST',
      token: admin.token
    });
    assert.equal(generated.response.status, 201);
    assert.equal(typeof generated.data.data.token, 'string');
    assert.ok(generated.data.data.token.length >= 32);

    const stored = await Contact.findById(contact._id).select('+trackingTokenHash');
    assert.equal(stored.trackingTokenHash, hashTrackingToken(generated.data.data.token));
    assert.notEqual(stored.trackingTokenHash, generated.data.data.token);

    const revoked = await request(`/api/v1/contacts/${contact._id}/tracking-token`, {
      method: 'DELETE',
      token: admin.token
    });
    assert.equal(revoked.response.status, 200);
    assert.equal(revoked.data.data.revoked, true);

    const afterRevoke = await Contact.findById(contact._id).select('+trackingTokenHash');
    assert.equal(afterRevoke.trackingTokenHash, undefined);
    assert.ok(afterRevoke.trackingTokenRevokedAt instanceof Date);
  });

}
