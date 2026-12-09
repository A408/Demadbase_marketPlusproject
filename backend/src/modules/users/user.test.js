import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../auth/session.model.js';
import { User } from './user.model.js';
import { listUsers, updateUser } from './user.controller.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('user listing escapes search input and returns pagination metadata', async () => {
  const originalFind = User.find;
  const originalCount = User.countDocuments;
  let capturedFilter;
  try {
    User.find = (filter) => {
      capturedFilter = filter;
      const query = {
        select() { return this; },
        sort() { return this; },
        skip() { return this; },
        limit() { return this; },
        populate() { return Promise.resolve([]); }
      };
      return query;
    };
    User.countDocuments = async () => 0;
    const res = response();
    await listUsers({ query: { q: 'a.*@example.com', role: 'Admin', page: '2', limit: '10' } }, res, (error) => { throw error; });
    assert.equal(res.statusCode, undefined);
    assert.equal(capturedFilter.role, 'Admin');
    assert.equal(capturedFilter.$or[0].name instanceof RegExp, true);
    assert.equal(capturedFilter.$or[0].name.test('a.*@example.com'), true);
    assert.equal(capturedFilter.$or[0].name.test('anything@example.com'), false);
    assert.deepEqual(res.body.meta, { page: 2, limit: 10, total: 0, pages: 0 });
  } finally {
    User.find = originalFind;
    User.countDocuments = originalCount;
  }
});

test('user listing rejects an unsupported role filter', async () => {
  const res = response();
  await listUsers({ query: { role: 'Root' } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.code, 'INVALID_ROLE_FILTER');
});

test('the last active Admin cannot be deactivated or demoted', async () => {
  const originalFindById = User.findById;
  const originalCount = User.countDocuments;
  const admin = {
    _id: '507f1f77bcf86cd799439011',
    role: 'Admin',
    active: true,
    managerId: null,
    save: async () => { throw new Error('save should not run'); }
  };
  try {
    User.findById = async () => admin;
    User.countDocuments = async (filter) => {
      assert.equal(filter.role, 'Admin');
      assert.equal(filter.active, true);
      return 0;
    };
    const res = response();
    await updateUser({
      params: { id: admin._id },
      user: { _id: '507f1f77bcf86cd799439022', role: 'Admin' },
      body: { active: false }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.error.code, 'LAST_ACTIVE_ADMIN');
  } finally {
    User.findById = originalFindById;
    User.countDocuments = originalCount;
  }
});

test('a Sales Manager with active representatives cannot be deactivated', async () => {
  const originalFindById = User.findById;
  const originalExists = User.exists;
  const manager = {
    _id: '507f1f77bcf86cd799439011',
    role: 'Sales Manager',
    active: true,
    managerId: null,
    save: async () => { throw new Error('save should not run'); }
  };
  try {
    User.findById = async () => manager;
    User.exists = async (filter) => {
      assert.equal(filter.managerId, manager._id);
      assert.equal(filter.active, true);
      return true;
    };
    const res = response();
    await updateUser({
      params: { id: manager._id },
      user: { _id: '507f1f77bcf86cd799439022', role: 'Admin' },
      body: { active: false }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.error.code, 'MANAGER_HAS_ACTIVE_REPRESENTATIVES');
  } finally {
    User.findById = originalFindById;
    User.exists = originalExists;
  }
});

test('deactivating a user revokes all of that user’s active sessions', async () => {
  const originalFindById = User.findById;
  const originalUpdateMany = Session.updateMany;
  const userId = '507f1f77bcf86cd799439011';
  const target = {
    _id: userId,
    role: 'Sales Representative',
    active: true,
    managerId: null,
    save: async function () { this.saved = true; }
  };
  let findCount = 0;
  let revokeFilter;
  let revokeUpdate;
  const safeUser = { _id: userId, name: 'Rep', role: 'Sales Representative', active: false };
  try {
    User.findById = () => {
      findCount += 1;
      if (findCount === 1) return Promise.resolve(target);
      return {
        select() { return this; },
        populate() { return Promise.resolve(safeUser); }
      };
    };
    Session.updateMany = async (filter, update) => {
      revokeFilter = filter;
      revokeUpdate = update;
      return { modifiedCount: 1 };
    };
    const res = response();
    await updateUser({
      params: { id: userId },
      user: { _id: '507f1f77bcf86cd799439022', role: 'Admin' },
      body: { active: false }
    }, res, (error) => { throw error; });
    assert.equal(target.active, false);
    assert.equal(target.saved, true);
    assert.equal(revokeFilter.userId, userId);
    assert.equal(revokeFilter.revokedAt, null);
    assert.ok(revokeUpdate.$set.revokedAt instanceof Date);
    assert.equal(res.body.data, safeUser);
  } finally {
    User.findById = originalFindById;
    Session.updateMany = originalUpdateMany;
  }
});
