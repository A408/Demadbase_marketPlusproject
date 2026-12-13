import test from 'node:test';
import assert from 'node:assert/strict';
import { Company } from '../companies/company.model.js';
import { Activity } from '../activities/activity.model.js';
import { Contact } from '../contacts/contact.model.js';
import { Lead } from '../leads/lead.model.js';
import { Task } from '../tasks/task.model.js';
import { User } from '../users/user.model.js';
import { buildBusinessContext, buildAssistantSystemPrompt, buildAccountIntelligenceContext, buildAccountIntelligencePrompt } from './ai.service.js';

function stubCompanyQuery(rows) {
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
    Company.find = () => stubCompanyQuery([{ name: 'Acme', industry: 'Software', intentScore: 85, intentBand: 'High', lifecycle: 'Prospect' }]);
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

test('AI business context does not expose lead records to Marketing Manager', async () => {
  const originals = {
    companyCount: Company.countDocuments,
    companyFind: Company.find,
    leadAggregate: Lead.aggregate,
    taskCount: Task.countDocuments
  };
  const leadMatches = [];
  const taskMatches = [];
  try {
    Company.countDocuments = async () => 8;
    Company.find = () => stubCompanyQuery([]);
    Lead.aggregate = async (pipeline) => {
      leadMatches.push(pipeline[0].$match);
      return [];
    };
    Task.countDocuments = async (filter) => {
      taskMatches.push(filter);
      return 0;
    };

    const managerId = '507f1f77bcf86cd799439033';
    const context = await buildBusinessContext({ _id: managerId, role: 'Marketing Manager' });
    assert.equal(context.accounts.total, 8);
    assert.equal(context.leads.total, 0);
    assert.deepEqual(leadMatches[0], { _id: null, createdAt: leadMatches[0].createdAt });
    assert.deepEqual(taskMatches[0].$or[0].assignedTo.$in.map(String), [managerId]);
    assert.match(context.scope, /no lead records/);
  } finally {
    Company.countDocuments = originals.companyCount;
    Company.find = originals.companyFind;
    Lead.aggregate = originals.leadAggregate;
    Task.countDocuments = originals.taskCount;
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


test('account intelligence scopes accounts and leads to the authenticated sales user', async () => {
  const originals = {
    companyFindOne: Company.findOne, activityCount: Activity.countDocuments,
    activityAggregate: Activity.aggregate, activityFind: Activity.find,
    contactCount: Contact.countDocuments, leadAggregate: Lead.aggregate
  };
  const companyId = '507f1f77bcf86cd799439011';
  const ownerId = '507f1f77bcf86cd799439022';
  const company = { _id: companyId, name: 'Acme', industry: 'Software', lifecycle: 'Prospect', intentScore: 75, intentBand: 'High' };
  let companyFilter;
  let leadFilter;
  try {
    Company.findOne = (filter) => {
      companyFilter = filter;
      return { select: () => ({ lean: async () => company }) };
    };
    Activity.countDocuments = async () => 4;
    Activity.aggregate = async () => [{ _id: 'pricing', count: 3, points: 15 }];
    Activity.find = () => ({ select() { return this; }, sort() { return this; }, limit() { return this; }, lean: async () => [] });
    Contact.countDocuments = async () => 2;
    Lead.aggregate = async (pipeline) => { leadFilter = pipeline[0].$match; return [{ _id: 'Qualified', count: 1, estimatedValue: 12000 }]; };

    const context = await buildAccountIntelligenceContext({ _id: ownerId, role: 'Sales Representative' }, companyId, 30);
    assert.deepEqual(companyFilter.ownerId.$in.map(String), [ownerId]);
    assert.deepEqual(leadFilter.ownerId.$in.map(String), [ownerId]);
    assert.equal(context.company.name, 'Acme');
    assert.equal(context.websiteActivity.totalEvents, 4);
    assert.equal(context.contacts.total, 2);
    assert.equal(context.leads[0].stage, 'Qualified');
  } finally {
    Company.findOne = originals.companyFindOne;
    Activity.countDocuments = originals.activityCount;
    Activity.aggregate = originals.activityAggregate;
    Activity.find = originals.activityFind;
    Contact.countDocuments = originals.contactCount;
    Lead.aggregate = originals.leadAggregate;
  }
});

test('account intelligence excludes lead aggregates for Marketing Manager', async () => {
  const originals = {
    companyFindOne: Company.findOne, activityCount: Activity.countDocuments,
    activityAggregate: Activity.aggregate, activityFind: Activity.find,
    contactCount: Contact.countDocuments, leadAggregate: Lead.aggregate
  };
  try {
    Company.findOne = () => ({ select: () => ({ lean: async () => ({
      _id: '507f1f77bcf86cd799439011', name: 'Acme', industry: 'Software',
      lifecycle: 'Prospect', intentScore: 10, intentBand: 'Low'
    }) }) });
    Activity.countDocuments = async () => 0;
    Activity.aggregate = async () => [];
    Activity.find = () => ({ select() { return this; }, sort() { return this; }, limit() { return this; }, lean: async () => [] });
    Contact.countDocuments = async () => 0;
    Lead.aggregate = async () => { throw new Error('Marketing Manager must not query leads'); };

    const context = await buildAccountIntelligenceContext({ _id: '507f1f77bcf86cd799439022', role: 'Marketing Manager' }, '507f1f77bcf86cd799439011');
    assert.equal(context.leads, 'not available to this role');
    assert.match(buildAccountIntelligencePrompt(context), /Do not expose internal IDs/);
  } finally {
    Company.findOne = originals.companyFindOne;
    Activity.countDocuments = originals.activityCount;
    Activity.aggregate = originals.activityAggregate;
    Activity.find = originals.activityFind;
    Contact.countDocuments = originals.contactCount;
    Lead.aggregate = originals.leadAggregate;
  }
});

test('account intelligence returns no context for an account outside the user scope', async () => {
  const original = Company.findOne;
  try {
    Company.findOne = () => ({ select: () => ({ lean: async () => null }) });
    const context = await buildAccountIntelligenceContext({ _id: '507f1f77bcf86cd799439022', role: 'Sales Representative' }, '507f1f77bcf86cd799439011');
    assert.equal(context, null);
  } finally {
    Company.findOne = original;
  }
});
