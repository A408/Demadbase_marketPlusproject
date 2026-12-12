import test from 'node:test';
import assert from 'node:assert/strict';
import { Contact } from './contact.model.js';
import { Company } from '../companies/company.model.js';
import { Lead } from '../leads/lead.model.js';
import {
  listContacts, getContact, createContact, updateContact, deleteContact,
  createContactTrackingToken, revokeContactTrackingToken
} from './contact.controller.js';
import { hashTrackingToken } from './tracking-token.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    send() { this.sent = true; return this; }
  };
}

test('contact listing applies escaped text search and pagination', async () => {
  const originalFind = Contact.find;
  const originalCount = Contact.countDocuments;
  let filter;
  try {
    Contact.find = (query) => {
      filter = query;
      return {
        sort() { return this; },
        skip() { return this; },
        limit() { return this; },
        populate() { return Promise.resolve([]); }
      };
    };
    Contact.countDocuments = async () => 0;
    const res = response();
    await listContacts({ query: { q: 'a.*@example.com', page: '2', limit: '5' }, user: { role: 'Admin' } }, res, (error) => { throw error; });
    assert.equal(filter.$or[2].email.test('a.*@example.com'), true);
    assert.equal(filter.$or[2].email.test('anything@example.com'), false);
    assert.deepEqual(res.body.meta, { page: 2, limit: 5, total: 0, pages: 0 });
  } finally {
    Contact.find = originalFind;
    Contact.countDocuments = originalCount;
  }
});

test('contact listing rejects oversized search input', async () => {
  const res = response();
  await listContacts({ query: { q: 'x'.repeat(101) }, user: { role: 'Admin' } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.code, 'INVALID_SEARCH');
});

test('contact detail returns linked leads and their count', async () => {
  const originalContactFindOne = Contact.findOne;
  const originalLeadFind = Lead.find;
  const originalLeadCount = Lead.countDocuments;
  const contact = { _id: '507f1f77bcf86cd799439011', firstName: 'Asha' };
  const leads = [{ status: 'Qualified' }];
  try {
    Contact.findOne = () => ({ populate: async () => contact });
    Lead.find = () => ({
      sort() { return this; },
      limit() { return this; },
      populate() { return this; },
      then(resolve, reject) { return Promise.resolve(leads).then(resolve, reject); }
    });
    Lead.countDocuments = async () => 1;
    const res = response();
    await getContact({ params: { id: contact._id }, user: { role: 'Admin' } }, res, (error) => { throw error; });
    assert.equal(res.body.data.contact, contact);
    assert.equal(res.body.data.leads, leads);
    assert.deepEqual(res.body.data.summary, { leads: 1 });
  } finally {
    Contact.findOne = originalContactFindOne;
    Lead.find = originalLeadFind;
    Lead.countDocuments = originalLeadCount;
  }
});

test('contact creation rejects duplicate email within the same company', async () => {
  const originalCompanyFindById = Company.findById;
  const originalContactExists = Contact.exists;
  const originalCreate = Contact.create;
  const companyId = '507f1f77bcf86cd799439011';
  try {
    Company.findById = async () => ({ _id: companyId });
    Contact.exists = async (filter) => {
      assert.equal(filter.companyId, companyId);
      assert.equal(filter.email, 'asha@example.com');
      return true;
    };
    Contact.create = async () => { throw new Error('create should not run'); };
    const res = response();
    await createContact({
      user: { role: 'Admin' },
      body: { companyId, firstName: 'Asha', email: 'ASHA@example.com' }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.error.code, 'DUPLICATE_CONTACT_EMAIL');
  } finally {
    Company.findById = originalCompanyFindById;
    Contact.exists = originalContactExists;
    Contact.create = originalCreate;
  }
});

test('contact update rejects an email already used by another contact in the company', async () => {
  const originalFindOne = Contact.findOne;
  const originalExists = Contact.exists;
  const companyId = '507f1f77bcf86cd799439011';
  const current = {
    _id: '507f1f77bcf86cd799439022',
    companyId,
    email: 'old@example.com',
    save: async () => { throw new Error('save should not run'); }
  };
  try {
    Contact.findOne = async () => current;
    Contact.exists = async (filter) => {
      assert.equal(filter.companyId, companyId);
      assert.equal(filter.email, 'new@example.com');
      assert.equal(filter._id.$ne, current._id);
      return true;
    };
    const res = response();
    await updateContact({
      params: { id: current._id },
      user: { role: 'Admin' },
      body: { email: 'new@example.com' }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.error.code, 'DUPLICATE_CONTACT_EMAIL');
  } finally {
    Contact.findOne = originalFindOne;
    Contact.exists = originalExists;
  }
});

test('contact deletion is blocked while leads reference the contact', async () => {
  const originalFindOne = Contact.findOne;
  const originalLeadExists = Lead.exists;
  const contact = {
    _id: '507f1f77bcf86cd799439011',
    deleteOne: async () => { throw new Error('delete should not run'); }
  };
  try {
    Contact.findOne = async () => contact;
    Lead.exists = async (filter) => {
      assert.equal(filter.contactId, contact._id);
      return true;
    };
    const res = response();
    await deleteContact({ params: { id: contact._id }, user: { role: 'Admin' } }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.error.code, 'CONTACT_HAS_LEADS');
  } finally {
    Contact.findOne = originalFindOne;
    Lead.exists = originalLeadExists;
  }
});

test('tracking-token creation stores only a hash and returns the raw token once', async () => {
  const originalFindOne = Contact.findOne;
  const originalCompanyFindById = Company.findById;
  const contact = {
    _id: '507f1f77bcf86cd799439011',
    companyId: '507f1f77bcf86cd799439022',
    save: async () => {}
  };
  try {
    Contact.findOne = async (filter) => {
      assert.deepEqual(filter, { _id: contact._id });
      return contact;
    };
    Company.findById = async () => ({ domain: 'acme.example' });
    const res = response();
    await createContactTrackingToken({
      params: { id: contact._id }, user: { role: 'Admin' }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 201);
    assert.equal(typeof res.body.data.token, 'string');
    assert.ok(res.body.data.token.length >= 32);
    assert.equal(contact.trackingTokenHash, hashTrackingToken(res.body.data.token));
    assert.notEqual(contact.trackingTokenHash, res.body.data.token);
    assert.equal(contact.trackingTokenRevokedAt, null);
  } finally {
    Contact.findOne = originalFindOne;
    Company.findById = originalCompanyFindById;
  }
});

test('tracking-token creation requires a registered company domain', async () => {
  const originalFindOne = Contact.findOne;
  const originalCompanyFindById = Company.findById;
  try {
    Contact.findOne = async () => ({
      _id: '507f1f77bcf86cd799439011',
      companyId: '507f1f77bcf86cd799439022'
    });
    Company.findById = async () => ({ domain: '' });
    const res = response();
    await createContactTrackingToken({
      params: { id: '507f1f77bcf86cd799439011' }, user: { role: 'Admin' }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.error.code, 'COMPANY_DOMAIN_REQUIRED');
  } finally {
    Contact.findOne = originalFindOne;
    Company.findById = originalCompanyFindById;
  }
});

test('tracking-token revocation clears the hash', async () => {
  const originalFindOne = Contact.findOne;
  const contact = {
    _id: '507f1f77bcf86cd799439011',
    trackingTokenHash: hashTrackingToken('existing-test-token-value-123456789'),
    trackingTokenRevokedAt: null,
    select() { return Promise.resolve(this); },
    save: async () => {}
  };
  try {
    Contact.findOne = () => ({ select: async () => contact });
    const res = response();
    await revokeContactTrackingToken({
      params: { id: contact._id }, user: { role: 'Admin' }
    }, res, (error) => { throw error; });
    assert.equal(res.body.data.revoked, true);
    assert.equal(contact.trackingTokenHash, undefined);
    assert.ok(contact.trackingTokenRevokedAt instanceof Date);
  } finally {
    Contact.findOne = originalFindOne;
  }
});
