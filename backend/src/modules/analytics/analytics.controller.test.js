import test from 'node:test';
import assert from 'node:assert/strict';
import { Company } from '../companies/company.model.js';
import { Contact } from '../contacts/contact.model.js';
import { Lead } from '../leads/lead.model.js';
import { Task } from '../tasks/task.model.js';
import { Activity } from '../activities/activity.model.js';
import { Campaign } from '../campaigns/campaign.model.js';
import { CampaignAccount } from '../campaigns/campaign-account.model.js';
import { User } from '../users/user.model.js';
import { getAnalyticsOverview } from './analytics.controller.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('Admin analytics returns persisted KPIs, pipeline, activity and campaign performance', async () => {
  const originals = {
    companyFind: Company.find, companyCount: Company.countDocuments, companyAggregate: Company.aggregate,
    contactCount: Contact.countDocuments, leadAggregate: Lead.aggregate, taskCount: Task.countDocuments,
    activityAggregate: Activity.aggregate, campaignFind: Campaign.find, campaignAggregate: CampaignAccount.aggregate
  };
  const companyId = '507f1f77bcf86cd799439011';
  try {
    Company.find = () => ({ distinct: async () => [companyId] });
    Company.countDocuments = async (filter) => filter.intentBand === 'High' ? 2 : 5;
    Company.aggregate = async () => [{ _id: 'High', count: 2 }, { _id: 'Low', count: 3 }];
    Contact.countDocuments = async () => 7;
    Lead.aggregate = async () => [
      { _id: 'New', count: 2, value: 200 },
      { _id: 'Converted', count: 1, value: 100 }
    ];
    Task.countDocuments = async (filter) => filter.status === 'Completed' ? 3 : filter.dueAt ? 1 : 6;
    Activity.aggregate = async (pipeline) => pipeline[1].$group._id === '$eventType'
      ? [{ _id: 'pricing', count: 4 }]
      : [{ _id: '2026-12-09', count: 4 }];
    Campaign.find = () => ({
      select() { return this; },
      sort: async () => [{ _id: '507f1f77bcf86cd799439022', name: 'Q4 webinar', status: 'Active', budget: 100000 }]
    });
    CampaignAccount.aggregate = async () => [{
      _id: '507f1f77bcf86cd799439022',
      totalAccounts: 10,
      responses: 4,
      conversions: 2,
      attributedRevenue: 50000
    }];

    const res = response();
    await getAnalyticsOverview({ query: { period: '7' }, user: { _id: '507f1f77bcf86cd799439033', role: 'Admin' } }, res, (error) => { throw error; });
    const { kpis } = res.body.data;
    assert.equal(kpis.companies, 5);
    assert.equal(kpis.highIntentAccounts, 2);
    assert.equal(kpis.contacts, 7);
    assert.equal(kpis.leads, 3);
    assert.equal(kpis.convertedLeads, 1);
    assert.equal(kpis.conversionRate, 33.3);
    assert.equal(kpis.pipelineValue, 200);
    assert.equal(kpis.openTasks, 6);
    assert.equal(kpis.overdueTasks, 1);
    assert.equal(kpis.completedTasks, 3);
    assert.equal(kpis.websiteEvents, 4);
    assert.equal(kpis.campaigns, 1);
    assert.equal(kpis.activeCampaigns, 1);
    assert.equal(kpis.attributedRevenue, 50000);
    assert.equal(res.body.data.leadPipeline[0].stage, 'New');
    assert.equal(res.body.data.activityTrend.length, 7);
    assert.equal(res.body.data.campaignPerformance[0].conversions, 2);
  } finally {
    Company.find = originals.companyFind;
    Company.countDocuments = originals.companyCount;
    Company.aggregate = originals.companyAggregate;
    Contact.countDocuments = originals.contactCount;
    Lead.aggregate = originals.leadAggregate;
    Task.countDocuments = originals.taskCount;
    Activity.aggregate = originals.activityAggregate;
    Campaign.find = originals.campaignFind;
    CampaignAccount.aggregate = originals.campaignAggregate;
  }
});

test('Sales Manager analytics restricts company, lead and task data to the manager team', async () => {
  const originals = {
    userFind: User.find, companyFind: Company.find, companyCount: Company.countDocuments,
    companyAggregate: Company.aggregate, contactCount: Contact.countDocuments,
    leadAggregate: Lead.aggregate, taskCount: Task.countDocuments,
    activityAggregate: Activity.aggregate
  };
  const managerId = '507f1f77bcf86cd799439011';
  const repId = '507f1f77bcf86cd799439022';
  let companyFilter;
  let leadFilter;
  let taskFilters = [];
  try {
    User.find = () => ({ distinct: async () => [repId] });
    Company.find = (filter) => {
      companyFilter = filter;
      return { distinct: async () => ['507f1f77bcf86cd799439033'] };
    };
    Company.countDocuments = async () => 2;
    Company.aggregate = async (pipeline) => {
      assert.deepEqual(pipeline[0].$match.ownerId.$in.map((id) => id.toString()), [managerId, repId]);
      return [{ _id: 'Medium', count: 2 }];
    };
    Contact.countDocuments = async () => 2;
    Lead.aggregate = async (pipeline) => {
      leadFilter = pipeline[0].$match;
      return [{ _id: 'Qualified', count: 1, value: 900 }];
    };
    Task.countDocuments = async (filter) => {
      taskFilters.push(filter);
      return 1;
    };
    Activity.aggregate = async () => [];

    const res = response();
    await getAnalyticsOverview({ query: { period: '30' }, user: { _id: managerId, role: 'Sales Manager' } }, res, (error) => { throw error; });
    assert.deepEqual(companyFilter.ownerId.$in.map((id) => id.toString()), [managerId, repId]);
    assert.deepEqual(leadFilter.ownerId.$in.map((id) => id.toString()), [managerId, repId]);
    assert.deepEqual(taskFilters[0].$or[0].assignedTo.$in.map((id) => id.toString()), [managerId, repId]);
    assert.equal(res.body.data.kpis.campaigns, 0);
    assert.equal(res.body.data.campaignPerformance.length, 0);
  } finally {
    User.find = originals.userFind;
    Company.find = originals.companyFind;
    Company.countDocuments = originals.companyCount;
    Company.aggregate = originals.companyAggregate;
    Contact.countDocuments = originals.contactCount;
    Lead.aggregate = originals.leadAggregate;
    Task.countDocuments = originals.taskCount;
    Activity.aggregate = originals.activityAggregate;
  }
});

test('analytics rejects unsupported reporting periods', async () => {
  const res = response();
  await getAnalyticsOverview({ query: { period: '14' }, user: { _id: '507f1f77bcf86cd799439011', role: 'Admin' } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.code, 'INVALID_ANALYTICS_PERIOD');
});


test('Sales Representative analytics is limited to records owned by that representative', async () => {
  const originals = {
    companyFind: Company.find, companyCount: Company.countDocuments,
    companyAggregate: Company.aggregate, contactCount: Contact.countDocuments,
    leadAggregate: Lead.aggregate, taskCount: Task.countDocuments,
    activityAggregate: Activity.aggregate, campaignFind: Campaign.find
  };
  const repId = '507f1f77bcf86cd799439044';
  let companyFilter;
  let leadFilter;
  let taskFilter;
  try {
    Company.find = (filter) => {
      companyFilter = filter;
      return { distinct: async () => ['507f1f77bcf86cd799439055'] };
    };
    Company.countDocuments = async () => 3;
    Company.aggregate = async () => [{ _id: 'High', count: 1 }];
    Contact.countDocuments = async () => 2;
    Lead.aggregate = async (pipeline) => {
      leadFilter = pipeline[0].$match;
      return [{ _id: 'New', count: 2, value: 400 }];
    };
    Task.countDocuments = async (filter) => { taskFilter = filter; return 1; };
    Activity.aggregate = async () => [];
    Campaign.find = () => { throw new Error('Sales representatives must not read campaign analytics'); };

    const res = response();
    await getAnalyticsOverview({
      query: { period: '30' },
      user: { _id: repId, role: 'Sales Representative' }
    }, res, (error) => { throw error; });

    assert.deepEqual(companyFilter.ownerId.$in, [repId]);
    assert.deepEqual(leadFilter.ownerId.$in, [repId]);
    assert.deepEqual(taskFilter.$or[0].assignedTo.$in, [repId]);
    assert.equal(res.body.data.kpis.companies, 3);
    assert.equal(res.body.data.kpis.leads, 2);
    assert.equal(res.body.data.kpis.campaigns, 0);
  } finally {
    Company.find = originals.companyFind;
    Company.countDocuments = originals.companyCount;
    Company.aggregate = originals.companyAggregate;
    Contact.countDocuments = originals.contactCount;
    Lead.aggregate = originals.leadAggregate;
    Task.countDocuments = originals.taskCount;
    Activity.aggregate = originals.activityAggregate;
    Campaign.find = originals.campaignFind;
  }
});
