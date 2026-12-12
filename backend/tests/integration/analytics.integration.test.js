import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { once } from 'node:events';

const sourceUri = process.env.TEST_MONGODB_URI;
const sourceDatabase = sourceUri ? new URL(sourceUri).pathname.replace(/^\//, '') : '';

if (!sourceUri) {
  test('analytics integration suite requires TEST_MONGODB_URI', {
    skip: 'Set TEST_MONGODB_URI to the disposable MongoDB 7 test URI.'
  }, () => {});
} else if (sourceDatabase !== 'marketpulse_test') {
  throw new Error('TEST_MONGODB_URI must point to the disposable marketpulse_test database.');
} else {
  const databaseUrl = new URL(sourceUri);
  databaseUrl.pathname = '/marketpulse_analytics_test';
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
  const { Task } = await import('../../src/modules/tasks/task.model.js');
  const { Activity } = await import('../../src/modules/activities/activity.model.js');
  const { Campaign } = await import('../../src/modules/campaigns/campaign.model.js');
  const { CampaignAccount } = await import('../../src/modules/campaigns/campaign-account.model.js');
  const { createAccessToken } = await import('../../src/modules/auth/auth.tokens.js');
  let server;
  let baseUrl;

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([
      User.init(), Session.init(), Company.init(), Contact.init(), Lead.init(),
      Task.init(), Activity.init(), Campaign.init(), CampaignAccount.init()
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
        CampaignAccount.deleteMany({}),
        Campaign.deleteMany({}),
        Activity.deleteMany({}),
        Task.deleteMany({}),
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
      CampaignAccount.deleteMany({}),
      Campaign.deleteMany({}),
      Activity.deleteMany({}),
      Task.deleteMany({}),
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
    const user = await User.create({
      name,
      email,
      role,
      managerId: managerId || null,
      active: true,
      passwordHash: await bcrypt.hash('integration-password', 4)
    });
    const session = await Session.create({
      userId: user._id,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
    return { user, token: createAccessToken(user, session._id) };
  }

  test('Admin overview aggregates CRM, tasks, website activity and campaign performance from MongoDB', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const companies = await Company.create([
      { name: 'High Intent Co', ownerId: admin.user._id, intentScore: 85, intentBand: 'High', industry: 'Software' },
      { name: 'Low Intent Co', ownerId: admin.user._id, intentScore: 15, intentBand: 'Low', industry: 'Retail' }
    ]);
    await Contact.create([
      { companyId: companies[0]._id, firstName: 'Asha', email: 'asha@example.com' },
      { companyId: companies[1]._id, firstName: 'Ravi', email: 'ravi@example.com' }
    ]);
    await Lead.create([
      { companyId: companies[0]._id, ownerId: admin.user._id, status: 'New', estimatedValue: 10000 },
      { companyId: companies[0]._id, ownerId: admin.user._id, status: 'Qualified', estimatedValue: 20000 },
      { companyId: companies[1]._id, ownerId: admin.user._id, status: 'Converted', estimatedValue: 5000 },
      { companyId: companies[1]._id, ownerId: admin.user._id, status: 'Lost', estimatedValue: 3000 }
    ]);

    const now = new Date();
    await Task.create([
      { title: 'Open task', assignedTo: admin.user._id, createdBy: admin.user._id, dueAt: new Date(now.getTime() + 86400000) },
      { title: 'Overdue task', assignedTo: admin.user._id, createdBy: admin.user._id, dueAt: new Date(now.getTime() - 86400000) },
      { title: 'Completed task', assignedTo: admin.user._id, createdBy: admin.user._id, dueAt: new Date(now.getTime() - 86400000), status: 'Completed' }
    ]);
    await Activity.create([
      {
        companyId: companies[0]._id, visitorId: 'visitor-admin-1', sessionId: 'session-admin-1',
        eventType: 'homepage', pagePath: '/', points: 5, idempotencyKey: 'analytics-event-1',
        occurredAt: new Date(now.getTime() - 86400000)
      },
      {
        companyId: companies[1]._id, visitorId: 'visitor-admin-2', sessionId: 'session-admin-2',
        eventType: 'pricing', pagePath: '/pricing', points: 20, idempotencyKey: 'analytics-event-2',
        occurredAt: new Date(now.getTime() - 3600000)
      },
      {
        companyId: companies[0]._id, visitorId: 'visitor-old', sessionId: 'session-old',
        eventType: 'product', pagePath: '/product', points: 10, idempotencyKey: 'analytics-event-old',
        occurredAt: new Date(now.getTime() - 15 * 86400000)
      }
    ]);

    const activeCampaign = await Campaign.create({
      name: 'Active Webinar', createdBy: admin.user._id, status: 'Active', budget: 100000
    });
    const draftCampaign = await Campaign.create({
      name: 'Draft Email', createdBy: admin.user._id, status: 'Draft', budget: 25000
    });
    await CampaignAccount.create([
      { campaignId: activeCampaign._id, companyId: companies[0]._id, addedBy: admin.user._id, status: 'Responded', attributedRevenue: 25000 },
      { campaignId: activeCampaign._id, companyId: companies[1]._id, addedBy: admin.user._id, status: 'Converted', attributedRevenue: 75000 }
    ]);

    const result = await request('/api/v1/analytics/overview?period=7', { token: admin.token });
    assert.equal(result.response.status, 200);
    const { kpis } = result.data.data;
    assert.equal(kpis.companies, 2);
    assert.equal(kpis.highIntentAccounts, 1);
    assert.equal(kpis.contacts, 2);
    assert.equal(kpis.leads, 4);
    assert.equal(kpis.convertedLeads, 1);
    assert.equal(kpis.conversionRate, 25);
    assert.equal(kpis.pipelineValue, 30000);
    assert.equal(kpis.openTasks, 2);
    assert.equal(kpis.overdueTasks, 1);
    assert.equal(kpis.completedTasks, 1);
    assert.equal(kpis.websiteEvents, 2);
    assert.equal(kpis.campaigns, 2);
    assert.equal(kpis.activeCampaigns, 1);
    assert.equal(kpis.attributedRevenue, 100000);
    assert.equal(result.data.data.activityTrend.length, 7);
    assert.equal(result.data.data.campaignPerformance.length, 2);
    assert.equal(result.data.data.campaignPerformance.find((item) => item.id === activeCampaign._id.toString()).conversions, 1);
    assert.equal(result.data.data.intentDistribution.reduce((sum, item) => sum + item.count, 0), 2);
  });

  test('Sales Manager overview excludes unrelated companies, leads, tasks and activity', async () => {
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
      { name: 'Manager Account', ownerId: manager.user._id, intentBand: 'Medium' },
      { name: 'Team Account', ownerId: representative.user._id, intentBand: 'High' },
      { name: 'Outside Account', ownerId: outsider.user._id, intentBand: 'High' }
    ]);
    await Contact.create([
      { companyId: companies[0]._id, firstName: 'Manager Contact' },
      { companyId: companies[1]._id, firstName: 'Team Contact' },
      { companyId: companies[2]._id, firstName: 'Outside Contact' }
    ]);
    await Lead.create([
      { companyId: companies[0]._id, ownerId: manager.user._id, status: 'New', estimatedValue: 1000 },
      { companyId: companies[1]._id, ownerId: representative.user._id, status: 'Qualified', estimatedValue: 2000 },
      { companyId: companies[2]._id, ownerId: outsider.user._id, status: 'Converted', estimatedValue: 9000 }
    ]);
    const dueAt = new Date(Date.now() + 86400000);
    await Task.create([
      { title: 'Manager task', assignedTo: manager.user._id, createdBy: manager.user._id, dueAt },
      { title: 'Team task', assignedTo: representative.user._id, createdBy: manager.user._id, dueAt },
      { title: 'Outside task', assignedTo: outsider.user._id, createdBy: outsider.user._id, dueAt }
    ]);
    await Activity.create([
      {
        companyId: companies[0]._id, visitorId: 'manager-visitor', sessionId: 'manager-session',
        eventType: 'homepage', points: 5, idempotencyKey: 'manager-activity'
      },
      {
        companyId: companies[1]._id, visitorId: 'team-visitor', sessionId: 'team-session',
        eventType: 'pricing', points: 20, idempotencyKey: 'team-activity'
      },
      {
        companyId: companies[2]._id, visitorId: 'outside-visitor', sessionId: 'outside-session',
        eventType: 'contact', points: 30, idempotencyKey: 'outside-activity'
      }
    ]);

    const result = await request('/api/v1/analytics/overview?period=30', { token: manager.token });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.data.kpis.companies, 2);
    assert.equal(result.data.data.kpis.contacts, 2);
    assert.equal(result.data.data.kpis.leads, 2);
    assert.equal(result.data.data.kpis.pipelineValue, 3000);
    assert.equal(result.data.data.kpis.openTasks, 2);
    assert.equal(result.data.data.kpis.websiteEvents, 2);
    assert.equal(result.data.data.kpis.campaigns, 0);
    assert.equal(result.data.data.campaignPerformance.length, 0);
  });

  test('Marketing Manager sees global company and campaign metrics but not Sales pipeline totals', async () => {
    const marketing = await createAuthenticatedUser({
      role: 'Marketing Manager', name: 'Marketing Manager', email: 'marketing@example.com'
    });
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Sales Rep', email: 'sales@example.com'
    });
    const company = await Company.create({
      name: 'Marketing Account', ownerId: representative.user._id, intentBand: 'High'
    });
    await Contact.create({ companyId: company._id, firstName: 'Marketing Contact' });
    await Lead.create({
      companyId: company._id, ownerId: representative.user._id, status: 'Qualified', estimatedValue: 5000
    });
    await Task.create([
      { title: 'Marketing task', assignedTo: marketing.user._id, createdBy: marketing.user._id, dueAt: new Date(Date.now() + 86400000) },
      { title: 'Sales task', assignedTo: representative.user._id, createdBy: representative.user._id, dueAt: new Date(Date.now() + 86400000) }
    ]);
    const campaign = await Campaign.create({
      name: 'Marketing Campaign', createdBy: marketing.user._id, status: 'Active', budget: 50000
    });
    await CampaignAccount.create({
      campaignId: campaign._id,
      companyId: company._id,
      addedBy: marketing.user._id,
      status: 'Responded',
      attributedRevenue: 15000
    });

    const result = await request('/api/v1/analytics/overview?period=30', { token: marketing.token });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.data.kpis.companies, 1);
    assert.equal(result.data.data.kpis.highIntentAccounts, 1);
    assert.equal(result.data.data.kpis.contacts, 1);
    assert.equal(result.data.data.kpis.leads, 0);
    assert.equal(result.data.data.leadPipeline.length, 0);
    assert.equal(result.data.data.kpis.openTasks, 1);
    assert.equal(result.data.data.kpis.campaigns, 1);
    assert.equal(result.data.data.kpis.activeCampaigns, 1);
    assert.equal(result.data.data.kpis.attributedRevenue, 15000);
  });

  test('Sales Representatives can access analytics scoped to their own records', async () => {
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Sales Rep', email: 'rep@example.com'
    });
    const result = await request('/api/v1/analytics/overview?period=30', { token: representative.token });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.data.kpis.companies, 0);
    assert.equal(result.data.data.kpis.leads, 0);
    assert.equal(result.data.data.kpis.campaigns, 0);
  });

  test('analytics rejects unsupported reporting periods', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const result = await request('/api/v1/analytics/overview?period=14', { token: admin.token });
    assert.equal(result.response.status, 400);
    assert.equal(result.data.error.code, 'INVALID_ANALYTICS_PERIOD');
  });
}
