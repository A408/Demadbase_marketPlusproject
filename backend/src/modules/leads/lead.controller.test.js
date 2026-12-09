import test from 'node:test';
import assert from 'node:assert/strict';
import { Lead } from './lead.model.js';
import { Company } from '../companies/company.model.js';
import { Contact } from '../contacts/contact.model.js';
import { User } from '../users/user.model.js';
import { Notification } from '../notifications/notification.model.js';
import { createLead, updateLead, updateLeadStatus } from './lead.controller.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('Admin must select an eligible lead owner when creating a lead', async () => {
  const originalCompanyExists = Company.exists;
  const originalUserFindOne = User.findOne;
  try {
    Company.exists = async () => true;
    User.findOne = async () => { throw new Error('owner lookup should not run'); };
    const res = response();
    await createLead({
      user: { _id: '507f1f77bcf86cd799439011', role: 'Admin' },
      body: { companyId: '507f1f77bcf86cd799439022', notes: 'Inbound enquiry' }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, 'ASSIGNEE_REQUIRED');
  } finally {
    Company.exists = originalCompanyExists;
    User.findOne = originalUserFindOne;
  }
});

test('Sales Manager can assign a lead to an active direct report and trigger a notification', async () => {
  const originals = {
    companyExists: Company.exists,
    userFind: User.find,
    userFindOne: User.findOne,
    leadCreate: Lead.create,
    notificationCreate: Notification.create
  };
  const managerId = '507f1f77bcf86cd799439011';
  const repId = '507f1f77bcf86cd799439022';
  const companyId = '507f1f77bcf86cd799439033';
  const createdLead = { _id: '507f1f77bcf86cd799439044', ownerId: repId };
  let createdData;
  let notification;
  try {
    Company.exists = async () => true;
    User.find = () => ({ distinct: async () => [repId] });
    User.findOne = async (filter) => {
      assert.equal(filter._id, repId);
      assert.equal(filter.active, true);
      return { _id: repId, role: 'Sales Representative' };
    };
    Lead.create = async (data) => { createdData = data; return createdLead; };
    Notification.create = async (data) => { notification = data; return data; };

    const res = response();
    await createLead({
      user: { _id: managerId, role: 'Sales Manager' },
      body: { companyId, ownerId: repId, notes: 'Qualified inbound account' }
    }, res, (error) => { throw error; });

    assert.equal(res.statusCode, 201);
    assert.equal(createdData.ownerId, repId);
    assert.equal(createdData.statusHistory[0].status, 'New');
    assert.equal(notification.userId, repId);
    assert.equal(notification.type, 'lead_assigned');
    assert.equal(notification.resourceId, createdLead._id);
  } finally {
    Company.exists = originals.companyExists;
    User.find = originals.userFind;
    User.findOne = originals.userFindOne;
    Lead.create = originals.leadCreate;
    Notification.create = originals.notificationCreate;
  }
});

test('Sales Representative cannot reassign a lead outside their own scope', async () => {
  const originalLeadFindOne = Lead.findOne;
  const originalUserFindOne = User.findOne;
  const lead = {
    _id: '507f1f77bcf86cd799439011',
    ownerId: '507f1f77bcf86cd799439011',
    companyId: '507f1f77bcf86cd799439033',
    save: async () => { throw new Error('save should not run'); }
  };
  try {
    Lead.findOne = async () => lead;
    User.findOne = async () => ({ _id: '507f1f77bcf86cd799439022', role: 'Sales Representative' });
    const res = response();
    await updateLead({
      params: { id: lead._id },
      user: { _id: lead.ownerId, role: 'Sales Representative' },
      body: { ownerId: '507f1f77bcf86cd799439022' }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.error.code, 'ASSIGNMENT_FORBIDDEN');
  } finally {
    Lead.findOne = originalLeadFindOne;
    User.findOne = originalUserFindOne;
  }
});

test('lead stage update rejects skipping required pipeline stages', async () => {
  const originalFindOne = Lead.findOne;
  const lead = {
    _id: '507f1f77bcf86cd799439011',
    ownerId: '507f1f77bcf86cd799439011',
    status: 'New',
    statusHistory: [],
    save: async () => { throw new Error('save should not run'); }
  };
  try {
    Lead.findOne = async () => lead;
    const res = response();
    await updateLeadStatus({
      params: { id: lead._id },
      user: { _id: lead.ownerId, role: 'Sales Representative' },
      body: { status: 'Converted' }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.error.code, 'INVALID_STATUS_TRANSITION');
  } finally {
    Lead.findOne = originalFindOne;
  }
});

test('marking a lead Lost requires a reason', async () => {
  const originalFindOne = Lead.findOne;
  const lead = {
    _id: '507f1f77bcf86cd799439011',
    ownerId: '507f1f77bcf86cd799439011',
    status: 'New',
    statusHistory: [],
    save: async () => { throw new Error('save should not run'); }
  };
  try {
    Lead.findOne = async () => lead;
    const res = response();
    await updateLeadStatus({
      params: { id: lead._id },
      user: { _id: lead.ownerId, role: 'Sales Representative' },
      body: { status: 'Lost' }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, 'LOST_REASON_REQUIRED');
  } finally {
    Lead.findOne = originalFindOne;
  }
});

test('successful stage update appends an audit-history entry', async () => {
  const originalFindOne = Lead.findOne;
  const leadId = '507f1f77bcf86cd799439011';
  const userId = '507f1f77bcf86cd799439011';
  const lead = {
    _id: leadId,
    ownerId: userId,
    status: 'New',
    statusHistory: [{ status: 'New', changedBy: userId }],
    save: async function () { this.saved = true; }
  };
  try {
    Lead.findOne = async () => lead;
    const res = response();
    await updateLeadStatus({
      params: { id: leadId },
      user: { _id: userId, role: 'Sales Representative' },
      body: { status: 'Contacted' }
    }, res, (error) => { throw error; });
    assert.equal(lead.status, 'Contacted');
    assert.equal(lead.statusHistory.length, 2);
    assert.equal(lead.statusHistory[1].changedBy, userId);
    assert.equal(lead.saved, true);
  } finally {
    Lead.findOne = originalFindOne;
  }
});
