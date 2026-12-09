import test from 'node:test';
import assert from 'node:assert/strict';
import { postCopilotMessage } from './copilot.controller.js';
import { Company } from '../companies/company.model.js';
import { Lead } from '../leads/lead.model.js';
import { Task } from '../tasks/task.model.js';
import { Campaign } from '../campaigns/campaign.model.js';
function response() { return { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } }; }

test('Copilot rejects empty and oversized messages before calling the provider', async () => {
  const previousKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    for (const message of ['', 'x'.repeat(1001)]) {
      const res = response();
      await postCopilotMessage({ body: { message }, user: { role: 'Admin' } }, res, (error) => { throw error; });
      assert.equal(res.statusCode, 400);
      assert.equal(res.body.error.code, 'INVALID_COPILOT_MESSAGE');
    }
  } finally {
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  }
});

test('Copilot reports missing provider configuration instead of returning a fake AI answer', async () => {
  const previousKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    const res = response();
    await postCopilotMessage({ body: { message: 'What should I focus on?' }, user: { role: 'Admin' } }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.error.code, 'COPILOT_NOT_CONFIGURED');
  } finally {
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  }
});

test('Marketing Manager Copilot context excludes lead metrics and scopes task totals to the signed-in user', async () => {
  const originals = {
    companyCount: Company.countDocuments,
    leadAggregate: Lead.aggregate,
    taskCount: Task.countDocuments,
    campaignCount: Campaign.countDocuments,
    fetch: globalThis.fetch,
    key: process.env.OPENAI_API_KEY
  };
  const taskFilters = [];
  let providerBody;
  process.env.OPENAI_API_KEY = 'test-key';
  Company.countDocuments = async (filter) => filter.intentBand === 'High' ? 1 : 4;
  Lead.aggregate = async () => { throw new Error('Marketing Manager must not query lead-level data'); };
  Task.countDocuments = async (filter) => { taskFilters.push(filter); return 2; };
  Campaign.countDocuments = async () => 3;
  globalThis.fetch = async (_url, options) => {
    providerBody = JSON.parse(options.body);
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Review the overdue tasks first.' } }] }) };
  };
  try {
    const res = response();
    await postCopilotMessage({
      body: { message: 'What should I focus on?' },
      user: { _id: '507f1f77bcf86cd799439011', role: 'Marketing Manager' }
    }, res, (error) => { throw error; });
    assert.equal(res.body.data.reply, 'Review the overdue tasks first.');
    assert.equal(taskFilters.length, 2);
    assert.equal(taskFilters[0].$or[0].assignedTo.$in[0], '507f1f77bcf86cd799439011');
    assert.equal(taskFilters[0].$or[1].createdBy.$in[0], '507f1f77bcf86cd799439011');
    assert.match(providerBody.messages[0].content, /lead-level data is not available/);
    assert.doesNotMatch(providerBody.messages[0].content, /contact email|visitorId|passwordHash/i);
  } finally {
    Company.countDocuments = originals.companyCount;
    Lead.aggregate = originals.leadAggregate;
    Task.countDocuments = originals.taskCount;
    Campaign.countDocuments = originals.campaignCount;
    globalThis.fetch = originals.fetch;
    if (originals.key === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originals.key;
  }
});
