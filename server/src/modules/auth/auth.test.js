import test from 'node:test';
import assert from 'node:assert/strict';
import { loginSchema, createUserSchema } from './auth.validation.js';

test('login validation normalizes email and rejects weak passwords', () => {
  const result = loginSchema.safeParse({ email: '  SALES@EXAMPLE.COM ', password: 'correct-horse' });
  assert.equal(result.success, true);
  assert.equal(result.data.email, 'sales@example.com');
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
