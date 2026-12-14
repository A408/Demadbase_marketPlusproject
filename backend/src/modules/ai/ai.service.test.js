import test from 'node:test';
import assert from 'node:assert/strict';
import { Company } from '../companies/company.model.js';
import { Lead } from '../leads/lead.model.js';
import { Task } from '../tasks/task.model.js';
import { User } from '../users/user.model.js';
import { Campaign } from '../campaigns/campaign.model.js';
import { CampaignAccount } from '../campaigns/campaign-account.model.js';
import { buildBusinessContext, buildAssistantSystemPrompt } from './ai.service.js';

function stubQuery(rows) {
  return {
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean: async () => rows
  };
}

test('AI business context scopes Sales Manager metrics to their active team', async () => {
  const originals = {
    userFind: User.find,
    companyCount: Company.countDocuments,
    companyFind: Company.find,
    leadAggregate: Lead.aggregate,
    taskCount: Task.countDocuments
  };
  const managerId = '507f1f77bcf86cd799439011';
  const repId = '507f1f77bcf86cd799439022';
  const leadMatches = [];
  const taskMatches = [];
  try {
    User.find = () => ({ distinct: async () => [repId] });
    Company.countDocuments = async () => 3;
    Company.find = () => stubQuery([{ name: 'Acme', industry: 'Software', intentScore: 85, intentBand: 'High', lifecycle: 'Prospect' }]);
    Lead.aggregate = async (pipeline) => {
      leadMatches.push(pipeline[0].$match);
      return pipeline[0].$match.createdAt
        ? [{ _id: 'Qualified', count: 2, estimatedValue: 25000 }]
        : [{ _id: null, total: 4, converted: 1, pipelineValue: 50000 }];
    };
    Task.countDocuments = async (filter) => {
      taskMatches.push(filter);
      return filter.dueAt ? 1 : filter.status === 'Completed' ? 2 : 5;
    };

    const context = await buildBusinessContext({ _id: managerId, role: 'Sales Manager' }, 30);
    assert.equal(context.accounts.total, 3);
    assert.equal(context.leads.total, 4);
    assert.equal(context.leads.converted, 1);
    assert.deepEqual(leadMatches[0].ownerId.$in.map(String), [managerId, repId]);
    assert.deepEqual(taskMatches[0].$or[0].assignedTo.$in.map(String), [managerId, repId]);
    assert.equal(context.highestIntentAccounts[0].name, 'Acme');
  } finally {
    User.find = originals.userFind;
    Company.countDocuments = originals.companyCount;
    Company.find = originals.companyFind;
    Lead.aggregate = originals.leadAggregate;
    Task.countDocuments = originals.taskCount;
  }
});

test('AI business context excludes lead records and includes campaign outcomes for Marketing Manager', async () => {
  const originals = {
    companyCount: Company.countDocuments,
    companyFind: Company.find,
    leadAggregate: Lead.aggregate,
    taskCount: Task.countDocuments,
    campaignFind: Campaign.find,
    campaignAggregate: CampaignAccount.aggregate
  };
  const leadMatches = [];
  const taskMatches = [];
  try {
    Company.countDocuments = async () => 8;
    Company.find = () => stubQuery([]);
    Lead.aggregate = async (pipeline) => {
      leadMatches.push(pipeline[0].$match);
      return [];
    };
    Task.countDocuments = async (filter) => {
      taskMatches.push(filter);
      return 0;
    };
    Campaign.find = () => stubQuery([{
      _id: { toString: () => 'campaign-1' },
      name: 'Q4 webinar',
      channel: 'Webinar',
      status: 'Active',
      budget: 1000,
      audienceRules: {}
    }]);
    CampaignAccount.aggregate = async () => [{
      _id: 'campaign-1',
      totalAccounts: 10,
      targeted: 5,
      engaged: 2,
      responded: 1,
      converted: 2,
      suppressed: 0,
      attributedRevenue: 5000
    }];

    const managerId = '507f1f77bcf86cd799439033';
    const context = await buildBusinessContext({ _id: managerId, role: 'Marketing Manager' });
    assert.equal(context.accounts.total, 8);
    assert.equal(Object.hasOwn(context, 'leads'), false);
    assert.equal(leadMatches.length, 2);
    assert.equal(leadMatches[0]._id, null);
    assert.deepEqual(taskMatches[0].$or[0].assignedTo.$in.map(String), [managerId]);
    assert.match(context.scope, /Lead records and sales-pipeline data are excluded/);
    assert.equal(context.campaigns.campaigns[0].accounts.total, 10);
    assert.equal(context.campaigns.campaigns[0].conversionRatePercent, 20);
  } finally {
    Company.countDocuments = originals.companyCount;
    Company.find = originals.companyFind;
    Lead.aggregate = originals.leadAggregate;
    Task.countDocuments = originals.taskCount;
    Campaign.find = originals.campaignFind;
    CampaignAccount.aggregate = originals.campaignAggregate;
  }
});

test('AI system prompt explicitly keeps the assistant read-only and grounded', () => {
  const prompt = buildAssistantSystemPrompt({
    userRole: 'Sales Representative',
    data: { accounts: { total: 2 }, leads: { total: 1 } }
  });
  assert.match(prompt, /using only the supplied MarketPulse business context/);
  assert.match(prompt, /read-only/);
  assert.match(prompt, /Sales Representative/);
});

test('Admin prompt describes organisation-wide account, lead, task and campaign analysis', () => {
  const prompt = buildAssistantSystemPrompt({ userRole: 'Admin', data: {} });
  assert.match(prompt, /organisation administrator/i);
  assert.match(prompt, /organisation-wide business health/i);
  assert.match(prompt, /all accounts, leads, tasks and campaigns/i);
});

test('Sales Manager prompt limits advice to their active direct reports', () => {
  const prompt = buildAssistantSystemPrompt({ userRole: 'Sales Manager', data: {} });
  assert.match(prompt, /active direct reports/i);
  assert.match(prompt, /no campaign data/i);
});

test('Sales Representative prompt limits advice to their own records', () => {
  const prompt = buildAssistantSystemPrompt({ userRole: 'Sales Representative', data: {} });
  assert.match(prompt, /individual Sales Representative/i);
  assert.match(prompt, /another representative/i);
});

test('Marketing Manager prompt excludes lead and sales-pipeline data', () => {
  const prompt = buildAssistantSystemPrompt({ userRole: 'Marketing Manager', data: {} });
  assert.match(prompt, /Lead records and sales-pipeline data are excluded/i);
  assert.match(prompt, /campaign aggregates/i);
});

test('unknown roles receive deny-by-default instructions', () => {
  const prompt = buildAssistantSystemPrompt({ userRole: 'Unknown', data: {} });
  assert.match(prompt, /no configured business role/i);
  assert.match(prompt, /Never reveal data omitted from the context/i);
});
