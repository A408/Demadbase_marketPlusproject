import test from 'node:test';
import assert from 'node:assert/strict';
import { changePasswordSchema, loginSchema, createUserSchema, requestAccessSchema } from './auth.validation.js';

test('login validation normalizes email and rejects weak passwords', () => {
  const result = loginSchema.safeParse({ email: '  SALES@EXAMPLE.COM ', password: 'correct-horse' });
  assert.equal(result.success, true);
  assert.equal(result.data.email, 'sales@example.com');
  assert.equal(result.data.rememberMe, false);
  assert.equal(loginSchema.safeParse({ email: 'sales@example.com', password: 'correct-horse', rememberMe: true }).data.rememberMe, true);
  assert.equal(loginSchema.safeParse({ email: 'sales@example.com', password: 'correct-horse', rememberMe: 'yes' }).success, false);
  assert.equal(loginSchema.safeParse({ email: 'bad-email', password: 'short' }).success, false);
});

test('user creation requires a long password and an allowed role', () => {
  const valid = { name: 'Sales Rep', email: 'rep@example.com', password: 'a-long-password-123', role: 'Sales Representative' };
  assert.equal(createUserSchema.safeParse(valid).success, true);
  assert.equal(createUserSchema.safeParse({ ...valid, role: 'Super Admin' }).success, false);
  assert.equal(createUserSchema.safeParse({ ...valid, password: 'weak' }).success, false);
  assert.equal(createUserSchema.safeParse({ ...valid, managerId:'507f1f77bcf86cd799439011' }).success, true);
  assert.equal(createUserSchema.safeParse({ ...valid, managerId:'not-an-id' }).success, false);
});

test('password change requires the current password and a different strong new password', () => {
  assert.equal(changePasswordSchema.safeParse({ currentPassword: 'current-pass-123', newPassword: 'new-password-456' }).success, true);
  assert.equal(changePasswordSchema.safeParse({ currentPassword: 'short', newPassword: 'new-password-456' }).success, false);
  assert.equal(changePasswordSchema.safeParse({ currentPassword: 'current-pass-123', newPassword: 'short' }).success, false);
  assert.equal(changePasswordSchema.safeParse({ currentPassword: 'same-password-123', newPassword: 'same-password-123' }).success, false);
});

test('team access requests accept only a valid name, email and strong password', () => {
  const valid = { name: 'New Team Member', email: 'NEW@EXAMPLE.COM', password: 'strong-request-password-123' };
  const result = requestAccessSchema.safeParse(valid);
  assert.equal(result.success, true);
  assert.equal(result.data.email, 'new@example.com');
  assert.equal(requestAccessSchema.safeParse({ ...valid, password: 'weak' }).success, false);
  assert.equal(requestAccessSchema.safeParse({ ...valid, password: 'abcdefgh' }).success, false);
  assert.equal(requestAccessSchema.safeParse({ ...valid, password: 'Abcdefgh' }).success, false);
  assert.equal(requestAccessSchema.safeParse({ ...valid, password: 'abcdefgh1' }).success, false);
  assert.equal(requestAccessSchema.safeParse({ ...valid, password: 'Abcdefgh1' }).success, true);
  assert.equal(requestAccessSchema.safeParse({ ...valid, password: 'Abcdefgh!' }).success, true);
  assert.equal(requestAccessSchema.safeParse({ ...valid, email: 'not-an-email' }).success, false);
});

import { forgotPasswordSchema, resetPasswordSchema } from './auth.validation.js';

test('forgot password accepts only a normalized valid email', () => {
  const result = forgotPasswordSchema.safeParse({ email: '  PERSON@EXAMPLE.COM ' });
  assert.equal(result.success, true);
  assert.equal(result.data.email, 'person@example.com');
  assert.equal(forgotPasswordSchema.safeParse({ email: 'not-an-email' }).success, false);
});

test('password reset requires a token and a strong new password', () => {
  assert.equal(resetPasswordSchema.safeParse({ token: 'a'.repeat(64), newPassword: 'new-secure-password-123' }).success, true);
  assert.equal(resetPasswordSchema.safeParse({ token: 'short', newPassword: 'new-secure-password-123' }).success, false);
  assert.equal(resetPasswordSchema.safeParse({ token: 'a'.repeat(64), newPassword: 'weak' }).success, false);
});
