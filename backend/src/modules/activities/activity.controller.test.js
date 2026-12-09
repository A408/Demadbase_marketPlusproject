import test from 'node:test';
import assert from 'node:assert/strict';
import { Activity } from './activity.model.js';
import { Company } from '../companies/company.model.js';
import { User } from '../users/user.model.js';
import { IntentSnapshot } from '../intent/intent-snapshot.model.js';
import { receiveTrackingEvent, listCompanyActivities } from './activity.controller.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('tracking events resolve the account from the registered Origin domain', async () => {
  const originals = {
    companyFindOne: Company.findOne,
    companyUpdateOne: Company.updateOne,
    companyFindById: Company.findById,
    activityFindOne: Activity.findOne,
    activityCreate: Activity.create,
    activityExists: Activity.exists,
    activityAggregate: Activity.aggregate,
    snapshotUpdate: IntentSnapshot.updateOne
  };
  const companyId = '507f1f77bcf86cd799439011';
  const company = { _id: companyId, name: 'Acme', ownerId: '507f1f77bcf86cd799439022', domain: 'acme.example', intentBand: 'Low' };
  const score = { intentScore: 5, intentBand: 'Low' };
  let savedEvent;
  let domainFilter;
  try {
    Company.findOne = async (filter) => { domainFilter = filter; return company; };
    Company.updateOne = async () => ({ modifiedCount: 1 });
    Company.findById = () => ({ select: async () => score });
    Activity.findOne = async () => null;
    Activity.create = async (event) => { savedEvent = event; return event; };
    Activity.exists = async () => false;
    Activity.aggregate = async () => [{ totalPoints: 5, homepageCount: 1 }];
    IntentSnapshot.updateOne = async () => ({ upsertedCount: 1 });

    const res = response();
    await receiveTrackingEvent({
      get(name) {
        if (name === 'origin') return 'https://www.acme.example';
        if (name === 'x-idempotency-key') return 'event-key-001';
        return undefined;
      },
      body: {
        consent: true,
        visitorId: '123e4567-e89b-42d3-a456-426614174000',
        sessionId: '123e4567-e89b-42d3-a456-426614174001',
        eventType: 'homepage',
        pagePath: '/',
        siteDomain: 'acme.example'
      }
    }, res, (error) => { throw error; });

    assert.deepEqual(domainFilter, { domain: 'acme.example' });
    assert.equal(savedEvent.companyId, companyId);
    assert.equal(savedEvent.siteDomain, 'acme.example');
    assert.equal(savedEvent.points, 5);
    assert.equal(res.statusCode, 202);
    assert.equal(res.body.data.intentScore, 5);
  } finally {
    Company.findOne = originals.companyFindOne;
    Company.updateOne = originals.companyUpdateOne;
    Company.findById = originals.companyFindById;
    Activity.findOne = originals.activityFindOne;
    Activity.create = originals.activityCreate;
    Activity.exists = originals.activityExists;
    Activity.aggregate = originals.activityAggregate;
    IntentSnapshot.updateOne = originals.snapshotUpdate;
  }
});

test('tracking rejects a payload domain that conflicts with the browser Origin', async () => {
  const originalCompanyFindOne = Company.findOne;
  try {
    Company.findOne = async () => { throw new Error('company lookup should not run'); };
    const res = response();
    await receiveTrackingEvent({
      get(name) {
        if (name === 'origin') return 'https://acme.example';
        if (name === 'x-idempotency-key') return 'event-key-002';
        return undefined;
      },
      body: {
        consent: true,
        visitorId: '123e4567-e89b-42d3-a456-426614174000',
        sessionId: '123e4567-e89b-42d3-a456-426614174001',
        eventType: 'pricing',
        siteDomain: 'other.example'
      }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.error.code, 'TRACKING_DOMAIN_MISMATCH');
  } finally {
    Company.findOne = originalCompanyFindOne;
  }
});

test('tracking rejects domains that are not registered to a company', async () => {
  const originalCompanyFindOne = Company.findOne;
  try {
    Company.findOne = async () => null;
    const res = response();
    await receiveTrackingEvent({
      get(name) {
        if (name === 'origin') return 'https://unknown.example';
        if (name === 'x-idempotency-key') return 'event-key-003';
        return undefined;
      },
      body: {
        consent: true,
        visitorId: '123e4567-e89b-42d3-a456-426614174000',
        sessionId: '123e4567-e89b-42d3-a456-426614174001',
        eventType: 'product',
        siteDomain: 'unknown.example'
      }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.error.code, 'TRACKING_DOMAIN_NOT_REGISTERED');
  } finally {
    Company.findOne = originalCompanyFindOne;
  }
});

test('activity timeline is restricted to companies visible to the current user', async () => {
  const originalCompanyFindOne = Company.findOne;
  const originalUserFind = User.find;
  const originalActivityFind = Activity.find;
  const originalActivityCount = Activity.countDocuments;
  const companyId = '507f1f77bcf86cd799439011';
  const managerId = '507f1f77bcf86cd799439022';
  const repId = '507f1f77bcf86cd799439033';
  let companyFilter;
  let activityFilter;
  try {
    User.find = () => ({ distinct: async () => [repId] });
    Company.findOne = (filter) => {
      companyFilter = filter;
      return { select: async () => ({ _id: companyId, name: 'Acme' }) };
    };
    Activity.find = (filter) => {
      activityFilter = filter;
      return {
        sort() { return this; },
        skip() { return this; },
        limit() { return this; },
        select() { return Promise.resolve([]); }
      };
    };
    Activity.countDocuments = async () => 0;

    const res = response();
    await listCompanyActivities({
      params: { companyId },
      query: { eventType: 'pricing', page: '1', limit: '20' },
      user: { _id: managerId, role: 'Sales Manager' }
    }, res, (error) => { throw error; });

    assert.deepEqual(companyFilter.ownerId.$in.map((id) => id.toString()), [managerId, repId]);
    assert.equal(activityFilter.companyId, companyId);
    assert.equal(activityFilter.eventType, 'pricing');
    assert.equal(res.body.meta.total, 0);
  } finally {
    Company.findOne = originalCompanyFindOne;
    User.find = originalUserFind;
    Activity.find = originalActivityFind;
    Activity.countDocuments = originalActivityCount;
  }
});
