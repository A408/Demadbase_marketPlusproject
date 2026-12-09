import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { Session } from './session.model.js';
import { ACCESS_TOKEN_TTL_SECONDS, createAccessToken, verifyAccessToken } from './auth.tokens.js';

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
