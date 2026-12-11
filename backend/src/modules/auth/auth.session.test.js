import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { env } from '../../config/env.js';
import { Session } from './session.model.js';
import { PasswordReset } from './password-reset.model.js';
import { ACCESS_TOKEN_TTL_SECONDS, REMEMBERED_SESSION_TTL_SECONDS, createAccessToken, verifyAccessToken } from './auth.tokens.js';
import { authenticate } from '../../middleware/authenticate.js';
import { User } from '../users/user.model.js';
import { changePassword, logout } from './auth.controller.js';

test('access tokens include the user, persisted session id and a 15-minute lifetime', () => {
  const user = { _id: '507f1f77bcf86cd799439011', role: 'Sales Representative' };
  const sessionId = '507f1f77bcf86cd799439022';
  const token = createAccessToken(user, sessionId);
  const payload = verifyAccessToken(token);

  assert.equal(payload.sub, user._id);
  assert.equal(payload.jti, sessionId);
  assert.equal(payload.role, user.role);
  assert.equal(payload.iss, 'marketpulse-api');
  assert.equal(payload.aud, 'marketpulse-workspace');
  assert.equal(payload.exp - payload.iat, ACCESS_TOKEN_TTL_SECONDS);
});

test('remembered access tokens use the 30-day session lifetime', () => {
  const user = { _id: '507f1f77bcf86cd799439011', role: 'Sales Representative' };
  const token = createAccessToken(user, '507f1f77bcf86cd799439022', REMEMBERED_SESSION_TTL_SECONDS);
  const payload = verifyAccessToken(token);
  assert.equal(payload.exp - payload.iat, 30 * 24 * 60 * 60);
});

test('access-token verification rejects a token signed with another secret', () => {
  const token = jwt.sign(
    { role: 'Admin' },
    'a-different-secret-that-is-long-enough-for-tests',
    { subject: '507f1f77bcf86cd799439011', jwtid: '507f1f77bcf86cd799439022', expiresIn: '15m', issuer: 'marketpulse-api', audience: 'marketpulse-workspace' }
  );

  assert.throws(() => verifyAccessToken(token));
});

test('session records require a user and expiration and define automatic expiry cleanup', () => {
  assert.equal(Session.schema.path('userId').isRequired, true);
  assert.equal(Session.schema.path('expiresAt').isRequired, true);
  assert.equal(Session.schema.path('revokedAt').defaultValue, null);

  const expiryIndex = Session.schema.indexes().find(([fields, options]) => fields.expiresAt === 1 && options.expireAfterSeconds === 0);
  assert.ok(expiryIndex, 'expired session records should be removed by MongoDB TTL cleanup');
});

test('access token verification rejects tokens without the expected issuer and audience', () => {
  const token = jwt.sign(
    { role: 'Admin' },
    env.JWT_ACCESS_SECRET,
    { subject: '507f1f77bcf86cd799439011', jwtid: '507f1f77bcf86cd799439022', expiresIn: '15m', issuer: 'untrusted-issuer', audience: 'marketpulse-workspace' }
  );

  assert.throws(() => verifyAccessToken(token));
});

test('authentication middleware accepts only an active persisted session', async () => {
  const originalFindSession = Session.findOne;
  const originalFindUser = User.findById;
  const userId = '507f1f77bcf86cd799439011';
  const sessionId = '507f1f77bcf86cd799439022';
  const user = { _id: userId, name: 'Test User', role: 'Sales Representative', active: true };
  const token = createAccessToken(user, sessionId);
  let nextCalled = false;
  const req = { get: () => `Bearer ${token}` };
  const res = {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };

  try {
    Session.findOne = async (filter) => {
      assert.equal(filter._id, sessionId);
      assert.equal(filter.userId, userId);
      assert.equal(filter.revokedAt, null);
      assert.ok(filter.expiresAt.$gt instanceof Date);
      return { _id: sessionId };
    };
    User.findById = () => ({ select: async () => user });

    await authenticate(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, true);
    assert.equal(req.user, user);
    assert.equal(req.authSessionId, sessionId);
  } finally {
    Session.findOne = originalFindSession;
    User.findById = originalFindUser;
  }
});

test('authentication middleware rejects a revoked or missing persisted session', async () => {
  const originalFindSession = Session.findOne;
  const userId = '507f1f77bcf86cd799439011';
  const token = createAccessToken({ _id: userId, role: 'Admin' }, '507f1f77bcf86cd799439022');
  const req = { get: () => `Bearer ${token}` };
  const res = {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  let nextCalled = false;

  try {
    Session.findOne = async () => null;
    await authenticate(req, res, () => { nextCalled = true; });
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.error.code, 'INVALID_SESSION');
    assert.equal(nextCalled, false);
  } finally {
    Session.findOne = originalFindSession;
  }
});

test('logout revokes the current persisted session', async () => {
  const originalUpdateOne = Session.updateOne;
  const sessionId = '507f1f77bcf86cd799439022';
  const userId = '507f1f77bcf86cd799439011';
  let updateFilter;
  let updateDocument;
  const req = { authSessionId: sessionId, user: { _id: userId } };
  const res = {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };

  try {
    Session.updateOne = async (filter, update) => {
      updateFilter = filter;
      updateDocument = update;
      return { modifiedCount: 1 };
    };
    await logout(req, res, (error) => { throw error; });
    assert.equal(res.statusCode, 200);
    assert.equal(updateFilter._id, sessionId);
    assert.equal(updateFilter.userId, userId);
    assert.equal(updateFilter.revokedAt, null);
    assert.ok(updateDocument.$set.revokedAt instanceof Date);
    assert.match(res.body.data.message, /revoked/i);
  } finally {
    Session.updateOne = originalUpdateOne;
  }
});

test('password change verifies the current password and revokes all active sessions', async () => {
  const originalFindById = User.findById;
  const originalUpdateMany = Session.updateMany;
  const originalResetDeleteMany = PasswordReset.deleteMany;
  const userId = '507f1f77bcf86cd799439011';
  const oldPassword = 'current-password-123';
  const newPassword = 'new-password-456';
  const user = {
    _id: userId,
    active: true,
    passwordHash: await bcrypt.hash(oldPassword, 4),
    save: async function () { this.saved = true; }
  };
  let revokedFilter;
  let revokedUpdate;
  const req = { user: { _id: userId }, body: { currentPassword: oldPassword, newPassword } };
  const res = { json(body) { this.body = body; return this; }, status(code) { this.statusCode = code; return this; } };

  try {
    User.findById = () => ({ select: async () => user });
    Session.updateMany = async (filter, update) => {
      revokedFilter = filter;
      revokedUpdate = update;
      return { modifiedCount: 1 };
    };
    PasswordReset.deleteMany = async () => ({ deletedCount: 0 });

    await changePassword(req, res, (error) => { throw error; });

    assert.equal(user.saved, true);
    assert.equal(await bcrypt.compare(newPassword, user.passwordHash), true);
    assert.equal(revokedFilter.userId, userId);
    assert.equal(revokedFilter.revokedAt, null);
    assert.ok(revokedUpdate.$set.revokedAt instanceof Date);
    assert.match(res.body.data.message, /sign in again/i);
  } finally {
    User.findById = originalFindById;
    Session.updateMany = originalUpdateMany;
    PasswordReset.deleteMany = originalResetDeleteMany;
  }
});

test('password change rejects an incorrect current password without changing the hash', async () => {
  const originalFindById = User.findById;
  const originalUpdateMany = Session.updateMany;
  const userId = '507f1f77bcf86cd799439011';
  const originalHash = await bcrypt.hash('actual-password-123', 4);
  const user = { _id: userId, active: true, passwordHash: originalHash };
  let sessionsTouched = false;
  const req = { user: { _id: userId }, body: { currentPassword: 'wrong-password-123', newPassword: 'new-password-456' } };
  const res = { json(body) { this.body = body; return this; }, status(code) { this.statusCode = code; return this; } };

  try {
    User.findById = () => ({ select: async () => user });
    Session.updateMany = async () => { sessionsTouched = true; };
    await changePassword(req, res, (error) => { throw error; });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, 'CURRENT_PASSWORD_INCORRECT');
    assert.equal(user.passwordHash, originalHash);
    assert.equal(sessionsTouched, false);
  } finally {
    User.findById = originalFindById;
    Session.updateMany = originalUpdateMany;
  }
});
