import test from 'node:test';
import assert from 'node:assert/strict';
import { Activity } from './activity.model.js';
import { Company } from '../companies/company.model.js';
import { Contact } from '../contacts/contact.model.js';
import { User } from '../users/user.model.js';
import { IntentSnapshot } from '../intent/intent-snapshot.model.js';
import { hashTrackingToken } from '../contacts/tracking-token.js';
import { receiveTrackingEvent, listCompanyActivities } from './activity.controller.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

function request(body, origin = 'https://acme.example') {
  return {
    body,
    get(name) {
      if (name === 'origin') return origin;
      if (name === 'x-idempotency-key') return 'event-key-001';
      return undefined;
    }
  };
}

test('events without a contact token remain anonymous and do not affect account intent', async () => {
  const originalCreate = Activity.create;
  const originalCompanyFindById = Company.findById;
  try {
    Activity.create = async () => { throw new Error('anonymous events must not be persisted'); };
    Company.findById = async () => { throw new Error('anonymous events must not resolve a company'); };
    const res = response();
    await receiveTrackingEvent(request({
      consent: true,
      visitorId: '123e4567-e89b-42d3-a456-426614174000',
      sessionId: '123e4567-e89b-42d3-a456-426614174001',
      eventType: 'homepage'
    }), res, (error) => { throw error; });
    assert.equal(res.statusCode, 202);
    assert.equal(res.body.data.accepted, false);
    assert.equal(res.body.data.anonymous, true);
  } finally {
    Activity.create = originalCreate;
    Company.findById = originalCompanyFindById;
  }
});

test('tracking resolves the contact and account from the hashed token, not the payload domain', async () => {
  const originals = {
    contactFindOne: Contact.findOne,
    companyFindById: Company.findById,
    companyUpdateOne: Company.updateOne,
    activityFindOne: Activity.findOne,
    activityCreate: Activity.create,
    activityExists: Activity.exists,
    activityAggregate: Activity.aggregate,
    snapshotUpdate: IntentSnapshot.updateOne
  };
  const companyId = '507f1f77bcf86cd799439011';
  const contactId = '507f1f77bcf86cd799439033';
  const company = { _id: companyId, name: 'Acme', ownerId: '507f1f77bcf86cd799439022', domain: 'acme.example', intentBand: 'Low' };
  const contact = { _id: contactId, companyId };
  const score = { intentScore: 5, intentBand: 'Low' };
  let tokenFilter;
  let savedEvent;
  try {
    Contact.findOne = async (filter) => { tokenFilter = filter; return contact; };
    Company.findById = () => ({
      then(resolve, reject) { return Promise.resolve(company).then(resolve, reject); },
      select: async () => score
    });
    Company.updateOne = async () => ({ modifiedCount: 1 });
    Activity.findOne = async () => null;
    Activity.create = async (event) => { savedEvent = event; return event; };
    Activity.exists = async () => false;
    Activity.aggregate = async () => [{ totalPoints: 5, homepageCount: 1 }];
    IntentSnapshot.updateOne = async () => ({ upsertedCount: 1 });

    const res = response();
    await receiveTrackingEvent(request({
      consent: true,
      trackingToken: 'a-valid-contact-tracking-token-123456789',
      visitorId: '123e4567-e89b-42d3-a456-426614174000',
      sessionId: '123e4567-e89b-42d3-a456-426614174001',
      eventType: 'homepage',
      pagePath: '/',
      siteDomain: 'acme.example'
    }), res, (error) => { throw error; });

    assert.deepEqual(tokenFilter, {
      trackingTokenHash: hashTrackingToken('a-valid-contact-tracking-token-123456789'),
      trackingTokenRevokedAt: null
    });
    assert.equal(savedEvent.companyId, companyId);
    assert.equal(savedEvent.contactId, contactId);
    assert.equal(savedEvent.siteDomain, 'acme.example');
    assert.equal(savedEvent.points, 5);
    assert.equal(res.statusCode, 202);
    assert.equal(res.body.data.accepted, true);
    assert.equal(res.body.data.anonymous, false);
    assert.equal('contactId' in res.body.data, false);
    assert.equal('intentScore' in res.body.data, false);
  } finally {
    Contact.findOne = originals.contactFindOne;
    Company.findById = originals.companyFindById;
    Company.updateOne = originals.companyUpdateOne;
    Activity.findOne = originals.activityFindOne;
    Activity.create = originals.activityCreate;
    Activity.exists = originals.activityExists;
    Activity.aggregate = originals.activityAggregate;
    IntentSnapshot.updateOne = originals.snapshotUpdate;
  }
});

test('tracking rejects invalid tokens without writing an activity', async () => {
  const originalContactFindOne = Contact.findOne;
  const originalActivityCreate = Activity.create;
  try {
    Contact.findOne = async () => null;
    Activity.create = async () => { throw new Error('invalid tokens must not create activity'); };
    const res = response();
    await receiveTrackingEvent(request({
      consent: true,
      trackingToken: 'a-valid-looking-but-unknown-token-123456789',
      visitorId: '123e4567-e89b-42d3-a456-426614174000',
      sessionId: '123e4567-e89b-42d3-a456-426614174001',
      eventType: 'pricing'
    }), res, (error) => { throw error; });
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.error.code, 'INVALID_TRACKING_TOKEN');
  } finally {
    Contact.findOne = originalContactFindOne;
    Activity.create = originalActivityCreate;
  }
});

test('tracking rejects a token used from a different registered website origin', async () => {
  const originalContactFindOne = Contact.findOne;
  const originalCompanyFindById = Company.findById;
  try {
    Contact.findOne = async () => ({ _id: '507f1f77bcf86cd799439033', companyId: '507f1f77bcf86cd799439011' });
    Company.findById = async () => ({
      _id: '507f1f77bcf86cd799439011', domain: 'acme.example'
    });
    const res = response();
    await receiveTrackingEvent(request({
      consent: true,
      trackingToken: 'a-valid-contact-tracking-token-123456789',
      visitorId: '123e4567-e89b-42d3-a456-426614174000',
      sessionId: '123e4567-e89b-42d3-a456-426614174001',
      eventType: 'pricing'
    }, 'https://other.example'), res, (error) => { throw error; });
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.error.code, 'TRACKING_DOMAIN_MISMATCH');
  } finally {
    Contact.findOne = originalContactFindOne;
    Company.findById = originalCompanyFindById;
  }
});

test('activity timeline remains restricted to companies visible to the current user', async () => {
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

test('tracking requires a registered company domain before contact attribution', async () => {
  const originalContactFindOne = Contact.findOne;
  const originalCompanyFindById = Company.findById;
  try {
    Contact.findOne = async () => ({ _id: '507f1f77bcf86cd799439033', companyId: '507f1f77bcf86cd799439011' });
    Company.findById = async () => ({
      _id: '507f1f77bcf86cd799439011', domain: ''
    });
    const res = response();
    await receiveTrackingEvent(request({
      consent: true,
      trackingToken: 'a-valid-contact-tracking-token-123456789',
      visitorId: '123e4567-e89b-42d3-a456-426614174000',
      sessionId: '123e4567-e89b-42d3-a456-426614174001',
      eventType: 'pricing'
    }), res, (error) => { throw error; });
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.error.code, 'TRACKING_DOMAIN_NOT_CONFIGURED');
  } finally {
    Contact.findOne = originalContactFindOne;
    Company.findById = originalCompanyFindById;
  }
});

