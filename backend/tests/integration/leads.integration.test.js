import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { once } from 'node:events';

const sourceUri = process.env.TEST_MONGODB_URI;
const sourceDatabase = sourceUri ? new URL(sourceUri).pathname.replace(/^\//, '') : '';

if (!sourceUri) {
  test('lead integration suite requires TEST_MONGODB_URI', {
    skip: 'Set TEST_MONGODB_URI to the disposable MongoDB 7 test URI.'
  }, () => {});
} else if (sourceDatabase !== 'marketpulse_test') {
  throw new Error('TEST_MONGODB_URI must point to the disposable marketpulse_test database.');
} else {
  const databaseUrl = new URL(sourceUri);
  databaseUrl.pathname = '/marketpulse_leads_test';
  const mongoUri = databaseUrl.toString();

  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongoUri;
  process.env.JWT_ACCESS_SECRET = 'marketpulse-integration-test-secret-32-characters-minimum';

  const mongooseModule = await import('mongoose');
  const mongoose = mongooseModule.default;
  const { app } = await import('../../src/app.js');
  const { User } = await import('../../src/modules/users/user.model.js');
  const { Session } = await import('../../src/modules/auth/session.model.js');
  const { Company } = await import('../../src/modules/companies/company.model.js');
  const { Contact } = await import('../../src/modules/contacts/contact.model.js');
  const { Lead } = await import('../../src/modules/leads/lead.model.js');
  const { Notification } = await import('../../src/modules/notifications/notification.model.js');
  let server;
  let baseUrl;

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([
      User.init(), Session.init(), Company.init(), Contact.init(), Lead.init(), Notification.init()
    ]);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Notification.deleteMany({}),
        Lead.deleteMany({}),
        Contact.deleteMany({}),
        Company.deleteMany({}),
        Session.deleteMany({}),
        User.deleteMany({})
      ]);
      await mongoose.disconnect();
    }
  });

  beforeEach(async () => {
    await Promise.all([
      Notification.deleteMany({}),
      Lead.deleteMany({}),
      Contact.deleteMany({}),
      Company.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({})
    ]);
  });

  async function request(path, { method = 'GET', token, body } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const data = await response.json().catch(() => null);
    return { response, data };
  }

  async function createAuthenticatedUser({ role, name, email, managerId } = {}) {
    await User.create({
      name,
      email,
      role,
      managerId: managerId || null,
      active: true,
      passwordHash: await bcrypt.hash('integration-password', 4)
    });
    const login = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email, password: 'integration-password' }
    });
    assert.equal(login.response.status, 200, `expected ${email} to authenticate`);
    const user = await User.findOne({ email });
    return { user, token: login.data.data.accessToken };
  }

  test('Sales Manager can assign a lead to a direct report and persist an assignment notification', async () => {
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Team Manager', email: 'manager@example.com'
    });
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Team Rep', email: 'rep@example.com', managerId: manager.user._id
    });
    const company = await Company.create({ name: 'Team Account', ownerId: manager.user._id });
    const contact = await Contact.create({
      companyId: company._id, firstName: 'Asha', email: 'asha@example.com'
    });

    const result = await request('/api/v1/leads', {
      method: 'POST',
      token: manager.token,
      body: {
        companyId: company._id.toString(),
        contactId: contact._id.toString(),
        ownerId: representative.user._id.toString(),
        notes: 'Qualified inbound account'
      }
    });

    assert.equal(result.response.status, 201);
    assert.equal(result.data.data.ownerId, representative.user._id.toString());
    assert.equal(result.data.data.status, 'New');
    assert.equal(result.data.data.statusHistory.length, 1);
    assert.equal(result.data.data.statusHistory[0].changedBy, manager.user._id.toString());

    const notification = await Notification.findOne({
      userId: representative.user._id,
      type: 'lead_assigned',
      resourceId: result.data.data._id
    });
    assert.ok(notification);
    assert.equal(notification.title, 'New lead assigned');
  });

  test('Admin must select an eligible Sales Manager or Sales Representative as lead owner', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const marketing = await createAuthenticatedUser({
      role: 'Marketing Manager', name: 'Marketing Lead', email: 'marketing@example.com'
    });
    const company = await Company.create({ name: 'Admin Account', ownerId: admin.user._id });

    const missing = await request('/api/v1/leads', {
      method: 'POST',
      token: admin.token,
      body: { companyId: company._id.toString(), notes: 'Needs an owner' }
    });
    assert.equal(missing.response.status, 400);
    assert.equal(missing.data.error.code, 'ASSIGNEE_REQUIRED');

    const invalidRole = await request('/api/v1/leads', {
      method: 'POST',
      token: admin.token,
      body: { companyId: company._id.toString(), ownerId: marketing.user._id.toString() }
    });
    assert.equal(invalidRole.response.status, 400);
    assert.equal(invalidRole.data.error.code, 'INVALID_ASSIGNEE_ROLE');

    const marketingAccess = await request('/api/v1/leads', { token: marketing.token });
    assert.equal(marketingAccess.response.status, 403);
  });

  test('Sales Representative cannot assign outside the team or link a contact from another company', async () => {
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Assigned Rep', email: 'rep@example.com'
    });
    const outsider = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Other Rep', email: 'other@example.com'
    });
    const ownCompany = await Company.create({ name: 'Owned Account', ownerId: representative.user._id });
    const outsideCompany = await Company.create({ name: 'Outside Account', ownerId: outsider.user._id });
    const outsideContact = await Contact.create({
      companyId: outsideCompany._id, firstName: 'Outside Contact'
    });

    const invalidContact = await request('/api/v1/leads', {
      method: 'POST',
      token: representative.token,
      body: {
        companyId: ownCompany._id.toString(),
        contactId: outsideContact._id.toString()
      }
    });
    assert.equal(invalidContact.response.status, 400);
    assert.equal(invalidContact.data.error.code, 'INVALID_CONTACT');

    const forbiddenOwner = await request('/api/v1/leads', {
      method: 'POST',
      token: representative.token,
      body: {
        companyId: ownCompany._id.toString(),
        ownerId: outsider.user._id.toString()
      }
    });
    assert.equal(forbiddenOwner.response.status, 403);
    assert.equal(forbiddenOwner.data.error.code, 'ASSIGNMENT_FORBIDDEN');
    assert.equal(await Lead.countDocuments(), 0);
  });

  test('lead stage changes enforce the pipeline and persist audit history', async () => {
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Pipeline Rep', email: 'rep@example.com'
    });
    const company = await Company.create({ name: 'Pipeline Account', ownerId: representative.user._id });
    const created = await request('/api/v1/leads', {
      method: 'POST',
      token: representative.token,
      body: { companyId: company._id.toString(), notes: 'Pipeline integration fixture' }
    });
    assert.equal(created.response.status, 201);
    const leadId = created.data.data._id;

    const invalidJump = await request(`/api/v1/leads/${leadId}/status`, {
      method: 'PATCH',
      token: representative.token,
      body: { status: 'Converted' }
    });
    assert.equal(invalidJump.response.status, 409);
    assert.equal(invalidJump.data.error.code, 'INVALID_STATUS_TRANSITION');

    const contacted = await request(`/api/v1/leads/${leadId}/status`, {
      method: 'PATCH',
      token: representative.token,
      body: { status: 'Contacted' }
    });
    assert.equal(contacted.response.status, 200);

    const qualified = await request(`/api/v1/leads/${leadId}/status`, {
      method: 'PATCH',
      token: representative.token,
      body: { status: 'Qualified' }
    });
    assert.equal(qualified.response.status, 200);

    const missingReason = await request(`/api/v1/leads/${leadId}/status`, {
      method: 'PATCH',
      token: representative.token,
      body: { status: 'Lost' }
    });
    assert.equal(missingReason.response.status, 400);
    assert.equal(missingReason.data.error.code, 'LOST_REASON_REQUIRED');

    const lost = await request(`/api/v1/leads/${leadId}/status`, {
      method: 'PATCH',
      token: representative.token,
      body: { status: 'Lost', lostReason: 'No budget this quarter' }
    });
    assert.equal(lost.response.status, 200);
    assert.equal(lost.data.data.status, 'Lost');
    assert.equal(lost.data.data.lostReason, 'No budget this quarter');
    assert.deepEqual(
      lost.data.data.statusHistory.map((entry) => entry.status),
      ['New', 'Contacted', 'Qualified', 'Lost']
    );
  });

  test('Sales Manager lead listing includes only leads owned by the manager and active direct reports', async () => {
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Team Manager', email: 'manager@example.com'
    });
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Team Rep', email: 'rep@example.com', managerId: manager.user._id
    });
    const outsider = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Other Rep', email: 'other@example.com'
    });
    const companies = await Company.create([
      { name: 'Manager Account', ownerId: manager.user._id },
      { name: 'Team Account', ownerId: representative.user._id },
      { name: 'Outside Account', ownerId: outsider.user._id }
    ]);
    await Lead.create([
      { companyId: companies[0]._id, ownerId: manager.user._id, notes: 'Manager lead' },
      { companyId: companies[1]._id, ownerId: representative.user._id, notes: 'Team lead' },
      { companyId: companies[2]._id, ownerId: outsider.user._id, notes: 'Outside lead' }
    ]);

    const result = await request('/api/v1/leads', { token: manager.token });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.meta.total, 2);
    assert.deepEqual(
      new Set(result.data.data.map((lead) => lead.notes)),
      new Set(['Manager lead', 'Team lead'])
    );
  });
}
