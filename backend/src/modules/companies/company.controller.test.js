import test from 'node:test';
import assert from 'node:assert/strict';
import { Company } from './company.model.js';
import { User } from '../users/user.model.js';
import { Contact } from '../contacts/contact.model.js';
import { Lead } from '../leads/lead.model.js';
import { getCompany, listCompanies, deleteCompany } from './company.controller.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    send() { this.sent = true; return this; }
  };
}

test('company detail returns the company, related contacts, leads and counts', async () => {
  const originals = {
    companyFindOne: Company.findOne,
    contactFind: Contact.find,
    leadFind: Lead.find,
    contactCount: Contact.countDocuments,
    leadCount: Lead.countDocuments
  };
  const company = { _id: '507f1f77bcf86cd799439011', name: 'Acme' };
  const contacts = [{ firstName: 'Asha' }];
  const leads = [{ status: 'Qualified' }];
  let companyFilter;
  let contactFilter;
  let leadFilter;

  try {
    Company.findOne = (filter) => {
      companyFilter = filter;
      return { populate: async () => company };
    };
    Contact.find = (filter) => {
      contactFilter = filter;
      const query = {
        sort() { return this; },
        limit() { return this; },
        select() { return Promise.resolve(contacts); }
      };
      return query;
    };
    Lead.find = (filter) => {
      leadFilter = filter;
      const query = {
        sort() { return this; },
        limit() { return this; },
        populate() { return this; },
        then(resolve, reject) { return Promise.resolve(leads).then(resolve, reject); }
      };
      return query;
    };
    Contact.countDocuments = async () => 3;
    Lead.countDocuments = async () => 2;

    const res = response();
    await getCompany({ params: { id: company._id }, user: { _id: '507f1f77bcf86cd799439022', role: 'Admin' } }, res, (error) => { throw error; });

    assert.equal(companyFilter._id, company._id);
    assert.equal(contactFilter.companyId, company._id);
    assert.equal(leadFilter.companyId, company._id);
    assert.equal(res.body.data.company, company);
    assert.equal(res.body.data.contacts, contacts);
    assert.equal(res.body.data.leads, leads);
    assert.deepEqual(res.body.data.summary, { contacts: 3, leads: 2 });
  } finally {
    Company.findOne = originals.companyFindOne;
    Contact.find = originals.contactFind;
    Lead.find = originals.leadFind;
    Contact.countDocuments = originals.contactCount;
    Lead.countDocuments = originals.leadCount;
  }
});

test('company list rejects an unsupported lifecycle filter', async () => {
  const res = response();
  await listCompanies({ query: { lifecycle: 'Archived' }, user: { role: 'Admin' } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.code, 'INVALID_LIFECYCLE_FILTER');
});

test('company list rejects search strings longer than the supported limit', async () => {
  const res = response();
  await listCompanies({ query: { q: 'x'.repeat(101) }, user: { role: 'Admin' } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.code, 'INVALID_SEARCH');
});

test('company deletion is blocked when contacts or leads still reference the account', async () => {
  const originalFindById = Company.findById;
  const originalContactExists = Contact.exists;
  const originalLeadExists = Lead.exists;
  let deleted = false;
  const company = { _id: '507f1f77bcf86cd799439011', deleteOne: async () => { deleted = true; } };

  try {
    Company.findById = async () => company;
    Contact.exists = async () => true;
    Lead.exists = async () => false;
    const res = response();
    await deleteCompany({ params: { id: company._id } }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.error.code, 'COMPANY_HAS_DEPENDENCIES');
    assert.equal(deleted, false);
  } finally {
    Company.findById = originalFindById;
    Contact.exists = originalContactExists;
    Lead.exists = originalLeadExists;
  }
});

test('Sales Manager company listing is restricted to the manager and active direct reports', async () => {
  const originalUserFind = User.find;
  const originalCompanyFind = Company.find;
  const originalCompanyCount = Company.countDocuments;
  const managerId = '507f1f77bcf86cd799439011';
  const repId = '507f1f77bcf86cd799439022';
  let companyFilter;

  try {
    User.find = (filter) => {
      assert.equal(filter.managerId, managerId);
      assert.equal(filter.active, true);
      return { distinct: async () => [repId] };
    };
    Company.find = (filter) => {
      companyFilter = filter;
      return {
        sort() { return this; },
        skip() { return this; },
        limit() { return this; },
        populate() { return Promise.resolve([]); }
      };
    };
    Company.countDocuments = async () => 0;

    const res = response();
    await listCompanies({
      query: {},
      user: { _id: managerId, role: 'Sales Manager' }
    }, res, (error) => { throw error; });

    assert.deepEqual(companyFilter.ownerId.$in.map((id) => id.toString()), [managerId, repId]);
    assert.deepEqual(res.body.meta, { page: 1, limit: 20, total: 0, pages: 0 });
  } finally {
    User.find = originalUserFind;
    Company.find = originalCompanyFind;
    Company.countDocuments = originalCompanyCount;
  }
});


test('Marketing Manager company detail hides lead records and lead counts', async () => {
  const originals = {
    companyFindOne: Company.findOne,
    contactFind: Contact.find,
    leadFind: Lead.find,
    contactCount: Contact.countDocuments,
    leadCount: Lead.countDocuments
  };
  const company = { _id: '507f1f77bcf86cd799439011', name: 'Acme' };
  let leadFindCalled = false;
  let leadCountCalled = false;

  try {
    Company.findOne = () => ({ populate: async () => company });
    Contact.find = () => ({
      sort() { return this; },
      limit() { return this; },
      select: async () => [{ firstName: 'Asha' }]
    });
    Lead.find = () => { leadFindCalled = true; return Promise.resolve([{ status: 'Qualified' }]); };
    Contact.countDocuments = async () => 1;
    Lead.countDocuments = async () => { leadCountCalled = true; return 1; };

    const res = response();
    await getCompany({
      params: { id: company._id },
      user: { _id: '507f1f77bcf86cd799439022', role: 'Marketing Manager' }
    }, res, (error) => { throw error; });

    assert.deepEqual(res.body.data.leads, []);
    assert.equal(res.body.data.summary.leads, 0);
    assert.equal(leadFindCalled, false);
    assert.equal(leadCountCalled, false);
  } finally {
    Company.findOne = originals.companyFindOne;
    Contact.find = originals.contactFind;
    Lead.find = originals.leadFind;
    Contact.countDocuments = originals.contactCount;
    Lead.countDocuments = originals.leadCount;
  }
});
