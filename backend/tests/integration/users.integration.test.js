import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { once } from 'node:events';

const sourceUri = process.env.TEST_MONGODB_URI;
const sourceDatabase = sourceUri ? new URL(sourceUri).pathname.replace(/^\//, '') : '';

if (!sourceUri) {
  test('user administration integration suite requires TEST_MONGODB_URI', {
    skip: 'Set TEST_MONGODB_URI to the disposable MongoDB 7 test URI.'
  }, () => {});
} else if (sourceDatabase !== 'marketpulse_test') {
  throw new Error('TEST_MONGODB_URI must point to the disposable marketpulse_test database.');
} else {
  const databaseUrl = new URL(sourceUri);
  databaseUrl.pathname = '/marketpulse_users_test';
  const mongoUri = databaseUrl.toString();

  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongoUri;
  process.env.JWT_ACCESS_SECRET = 'marketpulse-integration-test-secret-32-characters-minimum';

  const mongooseModule = await import('mongoose');
  const mongoose = mongooseModule.default;
  const { app } = await import('../../src/app.js');
  const { User } = await import('../../src/modules/users/user.model.js');
  const { Session } = await import('../../src/modules/auth/session.model.js');
  const { createAccessToken } = await import('../../src/modules/auth/auth.tokens.js');
  let server;
  let baseUrl;

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([User.init(), Session.init()]);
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
      await Promise.all([Session.deleteMany({}), User.deleteMany({})]);
      await mongoose.disconnect();
    }
  });

  beforeEach(async () => {
    await Promise.all([Session.deleteMany({}), User.deleteMany({})]);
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
    const user = await User.create({
      name,
      email,
      role,
      managerId: managerId || null,
      active: true,
      passwordHash: await bcrypt.hash('integration-password', 4)
    });
    const session = await Session.create({
      userId: user._id,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
    return { user, session, token: createAccessToken(user, session._id) };
  }

  test('Admin creates a Sales Representative with an active manager and duplicate email is rejected', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Team Manager', email: 'manager@example.com'
    });

    const created = await request('/api/v1/auth/register', {
      method: 'POST',
      token: admin.token,
      body: {
        name: 'New Representative',
        email: 'new.rep@example.com',
        password: 'strong-password-123',
        role: 'Sales Representative',
        managerId: manager.user._id.toString()
      }
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.data.data.user.email, 'new.rep@example.com');
    assert.equal(created.data.data.user.managerId, manager.user._id.toString());
    assert.equal(created.data.data.user.passwordHash, undefined);

    const stored = await User.findOne({ email: 'new.rep@example.com' }).select('+passwordHash');
    assert.ok(await bcrypt.compare('strong-password-123', stored.passwordHash));

    const duplicate = await request('/api/v1/auth/register', {
      method: 'POST',
      token: admin.token,
      body: {
        name: 'Duplicate Representative',
        email: 'new.rep@example.com',
        password: 'strong-password-123',
        role: 'Sales Representative'
      }
    });
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.data.error.code, 'EMAIL_IN_USE');
  });

  test('user creation rejects invalid manager assignments', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Inactive Manager', email: 'manager@example.com'
    });
    await User.updateOne({ _id: manager.user._id }, { $set: { active: false } });

    const invalidRole = await request('/api/v1/auth/register', {
      method: 'POST',
      token: admin.token,
      body: {
        name: 'Marketing User',
        email: 'marketing@example.com',
        password: 'strong-password-123',
        role: 'Marketing Manager',
        managerId: manager.user._id.toString()
      }
    });
    assert.equal(invalidRole.response.status, 400);
    assert.equal(invalidRole.data.error.code, 'INVALID_MANAGER');

    const inactiveManager = await request('/api/v1/auth/register', {
      method: 'POST',
      token: admin.token,
      body: {
        name: 'Sales Representative',
        email: 'rep@example.com',
        password: 'strong-password-123',
        role: 'Sales Representative',
        managerId: manager.user._id.toString()
      }
    });
    assert.equal(inactiveManager.response.status, 400);
    assert.equal(inactiveManager.data.error.code, 'INVALID_MANAGER');
  });

  test('Admin user list supports role filter, search and pagination without exposing password hashes', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    await User.create([
      { name: 'Sales Rep One', email: 'rep.one@example.com', role: 'Sales Representative', active: true, passwordHash: await bcrypt.hash('password-1', 4) },
      { name: 'Sales Rep Two', email: 'rep.two@example.com', role: 'Sales Representative', active: true, passwordHash: await bcrypt.hash('password-2', 4) },
      { name: 'Marketing User', email: 'marketing@example.com', role: 'Marketing Manager', active: true, passwordHash: await bcrypt.hash('password-3', 4) }
    ]);

    const result = await request('/api/v1/users?role=Sales%20Representative&q=rep&page=1&limit=1', {
      token: admin.token
    });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.meta.total, 2);
    assert.equal(result.data.meta.page, 1);
    assert.equal(result.data.meta.limit, 1);
    assert.equal(result.data.meta.pages, 2);
    assert.equal(result.data.data.length, 1);
    assert.equal(result.data.data[0].role, 'Sales Representative');
    assert.equal(result.data.data[0].passwordHash, undefined);

    const invalidRole = await request('/api/v1/users?role=Super%20Admin', { token: admin.token });
    assert.equal(invalidRole.response.status, 400);
    assert.equal(invalidRole.data.error.code, 'INVALID_ROLE_FILTER');

    const longSearch = await request(`/api/v1/users?q=${'x'.repeat(101)}`, { token: admin.token });
    assert.equal(longSearch.response.status, 400);
    assert.equal(longSearch.data.error.code, 'INVALID_SEARCH');
  });

  test('deactivating a user revokes all persisted sessions and invalidates the old access token', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Sales Rep', email: 'rep@example.com'
    });

    const updated = await request(`/api/v1/users/${representative.user._id}`, {
      method: 'PATCH',
      token: admin.token,
      body: { active: false }
    });
    assert.equal(updated.response.status, 200);
    assert.equal(updated.data.data.active, false);

    const storedSession = await Session.findById(representative.session._id);
    assert.ok(storedSession.revokedAt instanceof Date);

    const oldToken = await request('/api/v1/auth/me', { token: representative.token });
    assert.equal(oldToken.response.status, 401);
    assert.equal(oldToken.data.error.code, 'INVALID_SESSION');
  });

  test('Admin cannot deactivate itself or change its own role', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });

    const deactivateSelf = await request(`/api/v1/users/${admin.user._id}`, {
      method: 'PATCH',
      token: admin.token,
      body: { active: false }
    });
    assert.equal(deactivateSelf.response.status, 400);
    assert.equal(deactivateSelf.data.error.code, 'CANNOT_DEACTIVATE_SELF');

    const changeOwnRole = await request(`/api/v1/users/${admin.user._id}`, {
      method: 'PATCH',
      token: admin.token,
      body: { role: 'Sales Manager' }
    });
    assert.equal(changeOwnRole.response.status, 400);
    assert.equal(changeOwnRole.data.error.code, 'CANNOT_CHANGE_OWN_ROLE');
  });

  test('Sales Manager with active representatives cannot be deactivated until reports are reassigned', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Team Manager', email: 'manager@example.com'
    });
    const representative = await User.create({
      name: 'Direct Report',
      email: 'rep@example.com',
      role: 'Sales Representative',
      managerId: manager.user._id,
      active: true,
      passwordHash: await bcrypt.hash('integration-password', 4)
    });

    const blocked = await request(`/api/v1/users/${manager.user._id}`, {
      method: 'PATCH',
      token: admin.token,
      body: { active: false }
    });
    assert.equal(blocked.response.status, 409);
    assert.equal(blocked.data.error.code, 'MANAGER_HAS_ACTIVE_REPRESENTATIVES');

    const roleChangeBlocked = await request(`/api/v1/users/${manager.user._id}`, {
      method: 'PATCH',
      token: admin.token,
      body: { role: 'Admin' }
    });
    assert.equal(roleChangeBlocked.response.status, 409);
    assert.equal(roleChangeBlocked.data.error.code, 'MANAGER_HAS_ACTIVE_REPRESENTATIVES');

    const reassigned = await request(`/api/v1/users/${representative._id}`, {
      method: 'PATCH',
      token: admin.token,
      body: { managerId: null }
    });
    assert.equal(reassigned.response.status, 200);
    assert.equal(reassigned.data.data.managerId, null);

    const deactivated = await request(`/api/v1/users/${manager.user._id}`, {
      method: 'PATCH',
      token: admin.token,
      body: { active: false }
    });
    assert.equal(deactivated.response.status, 200);
    assert.equal(deactivated.data.data.active, false);
  });

  test('non-Admin users cannot list users or create accounts', async () => {
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Team Manager', email: 'manager@example.com'
    });

    const list = await request('/api/v1/users', { token: manager.token });
    assert.equal(list.response.status, 403);

    const create = await request('/api/v1/auth/register', {
      method: 'POST',
      token: manager.token,
      body: {
        name: 'Unauthorized User',
        email: 'unauthorized@example.com',
        password: 'strong-password-123',
        role: 'Sales Representative'
      }
    });
    assert.equal(create.response.status, 403);
  });
}
