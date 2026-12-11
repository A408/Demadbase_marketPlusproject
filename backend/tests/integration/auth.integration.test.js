import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { once } from 'node:events';

const mongoUri = process.env.TEST_MONGODB_URI;
const testDatabaseName = mongoUri ? new URL(mongoUri).pathname.replace(/^\//, '') : '';

if (!mongoUri) {
  test('authentication integration suite requires TEST_MONGODB_URI', {
    skip: 'Set TEST_MONGODB_URI to a disposable MongoDB 7 database.'
  }, () => {});
} else if (testDatabaseName !== 'marketpulse_test') {
  throw new Error('TEST_MONGODB_URI must target the disposable marketpulse_test database.');
} else {
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongoUri;
  process.env.JWT_ACCESS_SECRET = 'marketpulse-integration-test-secret-32-characters-minimum';

  const mongooseModule = await import('mongoose');
  const mongoose = mongooseModule.default;
  const { app } = await import('../../src/app.js');
  const { User } = await import('../../src/modules/users/user.model.js');
  const { Session } = await import('../../src/modules/auth/session.model.js');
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
      await Promise.all([User.deleteMany({}), Session.deleteMany({})]);
      await mongoose.disconnect();
    }
  });

  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Session.deleteMany({})]);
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

  async function createUser({ email = 'admin@example.com', role = 'Admin', active = true } = {}) {
    const user = await User.create({
      name: 'Integration Admin',
      email,
      role,
      active,
      passwordHash: await bcrypt.hash('integration-password', 4)
    });
    return user;
  }

  test('login persists a session and /me returns only safe user fields', async () => {
    await createUser();
    const { response, data } = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'ADMIN@example.com', password: 'integration-password' }
    });

    assert.equal(response.status, 200);
    assert.ok(data.data.accessToken);
    assert.equal(data.data.tokenType, 'Bearer');
    assert.equal(data.data.expiresIn, 900);
    assert.equal(data.data.user.email, 'admin@example.com');
    assert.equal(data.data.user.passwordHash, undefined);

    const session = await Session.findOne({ userId: data.data.user.id });
    assert.ok(session);
    assert.equal(session.revokedAt, null);
    assert.ok(session.expiresAt > new Date());

    const me = await request('/api/v1/auth/me', { token: data.data.accessToken });
    assert.equal(me.response.status, 200);
    assert.equal(me.data.data.user.email, 'admin@example.com');
    assert.equal(me.data.data.user.passwordHash, undefined);
  });

  test('login matches legacy mixed-case email records without changing stored data', async () => {
    await User.collection.insertOne({
      name: 'Legacy Case User',
      email: 'Legacy.Admin@Example.com',
      role: 'Admin',
      active: true,
      passwordHash: await bcrypt.hash('integration-password', 4),
      createdAt: new Date(),
      updatedAt: new Date()
    });

    const { response, data } = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'legacy.admin@example.com', password: 'integration-password' }
    });

    assert.equal(response.status, 200);
    assert.equal(data.data.user.email, 'Legacy.Admin@Example.com');
    assert.equal(await Session.countDocuments({ userId: data.data.user.id }), 1);
  });

  test('remember me creates a 30-day token and persisted session', async () => {
    await createUser();
    const { response, data } = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'admin@example.com', password: 'integration-password', rememberMe: true }
    });
    assert.equal(response.status, 200);
    assert.equal(data.data.expiresIn, 30 * 24 * 60 * 60);
    const session = await Session.findOne({ userId: data.data.user.id });
    assert.ok(session);
    const remainingSeconds = Math.round((session.expiresAt.getTime() - Date.now()) / 1000);
    assert.ok(remainingSeconds > 30 * 24 * 60 * 60 - 5);
    assert.ok(remainingSeconds <= 30 * 24 * 60 * 60);
  });

  test('logout revokes the persisted session and the same token cannot be reused', async () => {
    await createUser();
    const login = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'admin@example.com', password: 'integration-password' }
    });
    assert.equal(login.response.status, 200);

    const logout = await request('/api/v1/auth/logout', {
      method: 'POST',
      token: login.data.data.accessToken
    });
    assert.equal(logout.response.status, 200);
    assert.match(logout.data.data.message, /revoked/i);

    const storedSession = await Session.findOne({ userId: login.data.data.user.id });
    assert.ok(storedSession);
    assert.ok(storedSession.revokedAt instanceof Date);

    const me = await request('/api/v1/auth/me', { token: login.data.data.accessToken });
    assert.equal(me.response.status, 401);
    assert.equal(me.data.error.code, 'INVALID_SESSION');
  });

  test('password change revokes existing sessions and permits login with the new password', async () => {
    await createUser();
    const login = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'admin@example.com', password: 'integration-password' }
    });
    assert.equal(login.response.status, 200);

    const changed = await request('/api/v1/auth/password', {
      method: 'PATCH',
      token: login.data.data.accessToken,
      body: {
        currentPassword: 'integration-password',
        newPassword: 'new-integration-password'
      }
    });
    assert.equal(changed.response.status, 200);

    const oldTokenMe = await request('/api/v1/auth/me', { token: login.data.data.accessToken });
    assert.equal(oldTokenMe.response.status, 401);
    assert.equal(oldTokenMe.data.error.code, 'INVALID_SESSION');

    const oldPasswordLogin = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'admin@example.com', password: 'integration-password' }
    });
    assert.equal(oldPasswordLogin.response.status, 401);

    const newPasswordLogin = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'admin@example.com', password: 'new-integration-password' }
    });
    assert.equal(newPasswordLogin.response.status, 200);

    const newTokenMe = await request('/api/v1/auth/me', { token: newPasswordLogin.data.data.accessToken });
    assert.equal(newTokenMe.response.status, 200);
  });

  test('inactive users cannot create new sessions', async () => {
    await createUser({ active: false });
    const login = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'admin@example.com', password: 'integration-password' }
    });
    assert.equal(login.response.status, 401);
    assert.equal(login.data.error.code, 'INVALID_CREDENTIALS');
    assert.equal(await Session.countDocuments(), 0);
  });

  test('registration is denied without an authenticated Admin session', async () => {
    const result = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'New Representative',
        email: 'rep@example.com',
        password: 'a-strong-password-123',
        role: 'Sales Representative'
      }
    });
    assert.equal(result.response.status, 401);
    assert.equal(await User.countDocuments(), 0);
  });
}
