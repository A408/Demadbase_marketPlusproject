import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { once } from 'node:events';

const sourceUri = process.env.TEST_MONGODB_URI;
const sourceDatabase = sourceUri ? new URL(sourceUri).pathname.replace(/^\//, '') : '';

if (!sourceUri) {
  test('campaign integration suite requires TEST_MONGODB_URI', {
    skip: 'Set TEST_MONGODB_URI to the disposable MongoDB 7 test URI.'
  }, () => {});
} else if (sourceDatabase !== 'marketpulse_test') {
  throw new Error('TEST_MONGODB_URI must point to the disposable marketpulse_test database.');
} else {
  const databaseUrl = new URL(sourceUri);
  databaseUrl.pathname = '/marketpulse_campaigns_test';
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
  const { Campaign } = await import('../../src/modules/campaigns/campaign.model.js');
  const { CampaignAccount } = await import('../../src/modules/campaigns/campaign-account.model.js');
  let server;
  let baseUrl;

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([
      User.init(), Session.init(), Company.init(), Campaign.init(), CampaignAccount.init()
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

  async function createAuthenticatedUser({ role, name, email } = {}) {
    await User.create({
      name,
      email,
      role,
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

  test('only Admin and Marketing Manager can access campaigns; Marketing Manager can create one', async () => {
    const marketing = await createAuthenticatedUser({
      role: 'Marketing Manager', name: 'Marketing Manager', email: 'marketing@example.com'
    });
    const salesManager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Sales Manager', email: 'sales@example.com'
    });

    const denied = await request('/api/v1/campaigns', { token: salesManager.token });
    assert.equal(denied.response.status, 403);

    const created = await request('/api/v1/campaigns', {
      method: 'POST',
      token: marketing.token,
      body: {
        name: 'Q4 Account Nurture',
        channel: 'Email',
        budget: 50000,
        status: 'Draft'
      }
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.data.data.name, 'Q4 Account Nurture');
    assert.equal(created.data.data.createdBy, marketing.user._id.toString());
  });

  test('campaign creation and updates enforce date ranges and lifecycle transitions', async () => {
    const marketing = await createAuthenticatedUser({
      role: 'Marketing Manager', name: 'Marketing Manager', email: 'marketing@example.com'
    });

    const invalidDates = await request('/api/v1/campaigns', {
      method: 'POST',
      token: marketing.token,
      body: {
        name: 'Invalid Dates Campaign',
        startAt: '2026-12-20T00:00:00.000Z',
        endAt: '2026-12-10T00:00:00.000Z'
      }
    });
    assert.equal(invalidDates.response.status, 400);
    assert.equal(invalidDates.data.error.code, 'INVALID_DATE_RANGE');

    const created = await request('/api/v1/campaigns', {
      method: 'POST',
      token: marketing.token,
      body: { name: 'Lifecycle Campaign', startAt: '2026-12-10T00:00:00.000Z', endAt: '2026-12-20T00:00:00.000Z' }
    });
    assert.equal(created.response.status, 201);

    const invalidTransition = await request(`/api/v1/campaigns/${created.data.data._id}`, {
      method: 'PATCH',
      token: marketing.token,
      body: { status: 'Completed' }
    });
    assert.equal(invalidTransition.response.status, 409);
    assert.equal(invalidTransition.data.error.code, 'INVALID_CAMPAIGN_TRANSITION');

    const planned = await request(`/api/v1/campaigns/${created.data.data._id}`, {
      method: 'PATCH',
      token: marketing.token,
      body: { status: 'Planned' }
    });
    assert.equal(planned.response.status, 200);
    assert.equal(planned.data.data.status, 'Planned');
  });

  test('audience preview filters companies using industry, lifecycle and intent band', async () => {
    const marketing = await createAuthenticatedUser({
      role: 'Marketing Manager', name: 'Marketing Manager', email: 'marketing@example.com'
    });
    const campaign = await Campaign.create({
      name: 'Software High Intent',
      createdBy: marketing.user._id,
      audienceRules: { industry: 'Software', lifecycle: 'Prospect', intentBand: 'High' }
    });
    await Company.create([
      { name: 'Eligible One', industry: 'Software', lifecycle: 'Prospect', intentBand: 'High', ownerId: marketing.user._id },
      { name: 'Eligible Two', industry: 'Software', lifecycle: 'Prospect', intentBand: 'High', ownerId: marketing.user._id },
      { name: 'Wrong Industry', industry: 'Retail', lifecycle: 'Prospect', intentBand: 'High', ownerId: marketing.user._id },
      { name: 'Wrong Intent', industry: 'Software', lifecycle: 'Prospect', intentBand: 'Low', ownerId: marketing.user._id },
      { name: 'Wrong Lifecycle', industry: 'Software', lifecycle: 'Customer', intentBand: 'High', ownerId: marketing.user._id }
    ]);

    const result = await request(`/api/v1/campaigns/${campaign._id}/audience-preview`, { token: marketing.token });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.data.eligibleCount, 2);
    assert.deepEqual(
      new Set(result.data.data.sample.map((company) => company.name)),
      new Set(['Eligible One', 'Eligible Two'])
    );
  });

  test('campaign account inclusion enforces audience rules and is idempotent', async () => {
    const marketing = await createAuthenticatedUser({
      role: 'Marketing Manager', name: 'Marketing Manager', email: 'marketing@example.com'
    });
    const campaign = await Campaign.create({
      name: 'Targeted Campaign',
      createdBy: marketing.user._id,
      audienceRules: { industry: 'Software', intentBand: 'High' }
    });
    const companies = await Company.create([
      { name: 'Target One', industry: 'Software', intentBand: 'High', ownerId: marketing.user._id },
      { name: 'Target Two', industry: 'Software', intentBand: 'High', ownerId: marketing.user._id },
      { name: 'Not Eligible', industry: 'Retail', intentBand: 'Low', ownerId: marketing.user._id }
    ]);

    const first = await request(`/api/v1/campaigns/${campaign._id}/accounts`, {
      method: 'POST',
      token: marketing.token,
      body: { companyIds: [companies[0]._id.toString(), companies[1]._id.toString(), companies[0]._id.toString()] }
    });
    assert.equal(first.response.status, 201);
    assert.deepEqual(first.data.data, { added: 2, alreadyIncluded: 0, requested: 2 });

    const repeated = await request(`/api/v1/campaigns/${campaign._id}/accounts`, {
      method: 'POST',
      token: marketing.token,
      body: { companyIds: [companies[0]._id.toString(), companies[1]._id.toString()] }
    });
    assert.equal(repeated.response.status, 201);
    assert.deepEqual(repeated.data.data, { added: 0, alreadyIncluded: 2, requested: 2 });
    assert.equal(await CampaignAccount.countDocuments({ campaignId: campaign._id }), 2);

    const mismatch = await request(`/api/v1/campaigns/${campaign._id}/accounts`, {
      method: 'POST',
      token: marketing.token,
      body: { companyIds: [companies[2]._id.toString()] }
    });
    assert.equal(mismatch.response.status, 400);
    assert.equal(mismatch.data.error.code, 'AUDIENCE_RULE_MISMATCH');
    assert.equal(await CampaignAccount.countDocuments({ campaignId: campaign._id }), 2);
  });

  test('campaign account outcomes persist activity dates and attributed revenue in the summary', async () => {
    const marketing = await createAuthenticatedUser({
      role: 'Marketing Manager', name: 'Marketing Manager', email: 'marketing@example.com'
    });
    const company = await Company.create({ name: 'Campaign Customer', ownerId: marketing.user._id });
    const campaign = await Campaign.create({
      name: 'Revenue Campaign',
      createdBy: marketing.user._id,
      budget: 100000,
      status: 'Active'
    });
    const account = await CampaignAccount.create({
      campaignId: campaign._id,
      companyId: company._id,
      addedBy: marketing.user._id
    });

    const engaged = await request(`/api/v1/campaigns/${campaign._id}/accounts/${company._id}`, {
      method: 'PATCH',
      token: marketing.token,
      body: { status: 'Engaged' }
    });
    assert.equal(engaged.response.status, 200);
    assert.ok(engaged.data.data.lastActivityAt);

    const converted = await request(`/api/v1/campaigns/${campaign._id}/accounts/${company._id}`, {
      method: 'PATCH',
      token: marketing.token,
      body: { status: 'Converted', attributedRevenue: 75000, result: 'New customer' }
    });
    assert.equal(converted.response.status, 200);
    assert.equal(converted.data.data.attributedRevenue, 75000);
    assert.ok(converted.data.data.convertedAt);

    const summary = await request(`/api/v1/campaigns/${campaign._id}/summary`, { token: marketing.token });
    assert.equal(summary.response.status, 200);
    assert.equal(summary.data.data.totalAccounts, 1);
    assert.equal(summary.data.data.byStatus.Converted, 1);
    assert.equal(summary.data.data.responseRate, 100);
    assert.equal(summary.data.data.conversionRate, 100);
    assert.equal(summary.data.data.attributedRevenue, 75000);
    assert.equal(summary.data.data.budget, 100000);
    assert.ok(await CampaignAccount.exists({ _id: account._id }));
  });

  test('deleting a campaign removes its account membership records', async () => {
    const admin = await createAuthenticatedUser({
      role: 'Admin', name: 'Platform Admin', email: 'admin@example.com'
    });
    const company = await Company.create({ name: 'Campaign Account', ownerId: admin.user._id });
    const campaign = await Campaign.create({
      name: 'Active Campaign',
      createdBy: admin.user._id,
      status: 'Active'
    });
    await CampaignAccount.create({
      campaignId: campaign._id,
      companyId: company._id,
      addedBy: admin.user._id
    });

    const deleted = await request(`/api/v1/campaigns/${campaign._id}`, {
      method: 'DELETE',
      token: admin.token
    });
    assert.equal(deleted.response.status, 204);
    assert.equal(await Campaign.exists({ _id: campaign._id }), null);
    assert.equal(await CampaignAccount.countDocuments({ campaignId: campaign._id }), 0);
  });
}
