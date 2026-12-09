import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { once } from 'node:events';

const sourceUri = process.env.TEST_MONGODB_URI;
const sourceDatabase = sourceUri ? new URL(sourceUri).pathname.replace(/^\//, '') : '';

if (!sourceUri) {
  test('company integration suite requires TEST_MONGODB_URI', {
    skip: 'Set TEST_MONGODB_URI to the disposable MongoDB 7 test URI.'
  }, () => {});
} else if (sourceDatabase !== 'marketpulse_test') {
  throw new Error('TEST_MONGODB_URI must point to the disposable marketpulse_test database.');
} else {
  const databaseUrl = new URL(sourceUri);
  databaseUrl.pathname = '/marketpulse_companies_test';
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
  let server;
  let baseUrl;

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([User.init(), Session.init(), Company.init(), Contact.init()]);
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

  test('Sales Manager sees only companies owned by the manager and active direct reports', async () => {
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Team Manager', email: 'manager@example.com'
    });
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Team Rep', email: 'rep@example.com', managerId: manager.user._id
    });
    const outsider = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Other Rep', email: 'other@example.com'
    });

    await Company.create([
      { name: 'Manager Account', ownerId: manager.user._id },
      { name: 'Team Account', ownerId: representative.user._id },
      { name: 'Outside Account', ownerId: outsider.user._id }
    ]);

    const result = await request('/api/v1/companies', { token: manager.token });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.meta.total, 2);
    assert.deepEqual(
      new Set(result.data.data.map((company) => company.name)),
      new Set(['Manager Account', 'Team Account'])
    );
  });

  test('Sales Manager can assign a company to a direct report but not an outside representative', async () => {
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Team Manager', email: 'manager@example.com'
    });
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Team Rep', email: 'rep@example.com', managerId: manager.user._id
    });
    const outsider = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Other Rep', email: 'other@example.com'
    });

    const allowed = await request('/api/v1/companies', {
      method: 'POST',
      token: manager.token,
      body: { name: 'Assigned Account', ownerId: representative.user._id.toString() }
    });
    assert.equal(allowed.response.status, 201);
    assert.equal(allowed.data.data.ownerId, representative.user._id.toString());

    const denied = await request('/api/v1/companies', {
      method: 'POST',
      token: manager.token,
      body: { name: 'Out of Team Account', ownerId: outsider.user._id.toString() }
    });
    assert.equal(denied.response.status, 403);
    assert.equal(denied.data.error.code, 'OWNER_OUT_OF_SCOPE');
  });

  test('Sales Representative cannot read or update another representative company', async () => {
    const owner = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Account Owner', email: 'owner@example.com'
    });
    const other = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Other Rep', email: 'other@example.com'
    });
    const company = await Company.create({ name: 'Private Account', ownerId: owner.user._id });

    const read = await request(`/api/v1/companies/${company._id}`, { token: other.token });
    assert.equal(read.response.status, 404);
    assert.equal(read.data.error.code, 'COMPANY_NOT_FOUND');

    const update = await request(`/api/v1/companies/${company._id}`, {
      method: 'PATCH',
      token: other.token,
      body: { lifecycle: 'Customer' }
    });
    assert.equal(update.response.status, 404);
    assert.equal(update.data.error.code, 'COMPANY_NOT_FOUND');

    const stored = await Company.findById(company._id);
    assert.equal(stored.lifecycle, 'Prospect');
  });

  test('Admin cannot delete a company that has contacts and can mark it Inactive instead', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const company = await Company.create({ name: 'Linked Account', ownerId: admin.user._id });
    await Contact.create({ companyId: company._id, firstName: 'Asha', lastName: 'Shah' });

    const deleted = await request(`/api/v1/companies/${company._id}`, {
      method: 'DELETE',
      token: admin.token
    });
    assert.equal(deleted.response.status, 409);
    assert.equal(deleted.data.error.code, 'COMPANY_HAS_DEPENDENCIES');

    const archived = await request(`/api/v1/companies/${company._id}`, {
      method: 'PATCH',
      token: admin.token,
      body: { lifecycle: 'Inactive' }
    });
    assert.equal(archived.response.status, 200);
    assert.equal(archived.data.data.lifecycle, 'Inactive');
    assert.ok(await Company.exists({ _id: company._id }));
  });
}
