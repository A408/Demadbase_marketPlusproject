import test from 'node:test';
import assert from 'node:assert/strict';
import { Company } from '../companies/company.model.js';
import { User } from '../users/user.model.js';
import { IntentSnapshot } from './intent-snapshot.model.js';
import { getCompanyIntent } from './intent.controller.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('company intent endpoint returns score breakdown and recent history', async () => {
  const originalCompanyFindOne = Company.findOne;
  const originalSnapshotFindOne = IntentSnapshot.findOne;
  const originalSnapshotFind = IntentSnapshot.find;
  const companyId = '507f1f77bcf86cd799439011';
  const company = { name: 'Acme', intentScore: 75, intentBand: 'High' };
  const latest = { score: 75, band: 'High', breakdown: { pricing: { count: 2, points: 40 } } };
  const history = [latest];
  try {
    Company.findOne = () => ({ select: async () => company });
    IntentSnapshot.findOne = () => ({ sort: async () => latest });
    IntentSnapshot.find = () => ({ sort() { return this; }, limit: async () => history });
    const res = response();
    await getCompanyIntent({
      params: { companyId },
      user: { _id: '507f1f77bcf86cd799439022', role: 'Admin' }
    }, res, (error) => { throw error; });
    assert.equal(res.body.data.score, 75);
    assert.equal(res.body.data.band, 'High');
    assert.deepEqual(res.body.data.breakdown, latest.breakdown);
    assert.equal(res.body.data.history, history);
  } finally {
    Company.findOne = originalCompanyFindOne;
    IntentSnapshot.findOne = originalSnapshotFindOne;
    IntentSnapshot.find = originalSnapshotFind;
  }
});

test('company intent endpoint enforces Sales Representative ownership scope', async () => {
  const originalCompanyFindOne = Company.findOne;
  const userId = '507f1f77bcf86cd799439022';
  let filter;
  try {
    Company.findOne = (query) => {
      filter = query;
      return { select: async () => null };
    };
    const res = response();
    await getCompanyIntent({
      params: { companyId: '507f1f77bcf86cd799439011' },
      user: { _id: userId, role: 'Sales Representative' }
    }, res, (error) => { throw error; });
    assert.equal(filter.ownerId.$in[0], userId);
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.error.code, 'COMPANY_NOT_FOUND');
  } finally {
    Company.findOne = originalCompanyFindOne;
  }
});

test('company intent endpoint rejects malformed company ids', async () => {
  const res = response();
  await getCompanyIntent({
    params: { companyId: 'not-an-object-id' },
    user: { _id: '507f1f77bcf86cd799439022', role: 'Admin' }
  }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.code, 'INVALID_COMPANY_ID');
});
