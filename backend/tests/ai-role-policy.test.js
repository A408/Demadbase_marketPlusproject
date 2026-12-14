import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAssistantSystemPrompt } from '../src/modules/ai/ai.service.js';

const baseData = {
  scope: 'role-scoped sample records',
  reportingPeriodDays: 30,
  accounts: { total: 12, highIntent: 3 },
  tasks: { open: 4, overdue: 1, completedInPeriod: 2 }
};

test('Admin Copilot is instructed to analyse organisation-wide business data', () => {
  const prompt = buildAssistantSystemPrompt({ userRole: 'Admin', data: { ...baseData, leads: { total: 20 } } });
  assert.match(prompt, /organisation-wide oversight/i);
  assert.match(prompt, /all organisation accounts, leads, pipeline, conversion and tasks/i);
});

test('Sales Manager Copilot is restricted to the manager and direct reports', () => {
  const prompt = buildAssistantSystemPrompt({ userRole: 'Sales Manager', data: { ...baseData, leads: { total: 8 } } });
  assert.match(prompt, /directly managed active reports/i);
  assert.match(prompt, /Never infer or discuss another manager.s team/i);
});

test('Sales Representative Copilot is restricted to personal assigned work', () => {
  const prompt = buildAssistantSystemPrompt({ userRole: 'Sales Representative', data: { ...baseData, leads: { total: 2 } } });
  assert.match(prompt, /own assigned accounts, leads and tasks/i);
  assert.match(prompt, /Do not compare the representative with colleagues/i);
});

test('Marketing Manager Copilot does not claim access to lead or campaign metrics', () => {
  const prompt = buildAssistantSystemPrompt({ userRole: 'Marketing Manager', data: baseData });
  assert.match(prompt, /organisation-wide account and buying-intent summaries/i);
  assert.match(prompt, /Lead records, lead conversion, pipeline value, campaign performance and channel attribution are not included/i);
  assert.match(prompt, /Never turn missing data into a zero/i);
});

test('Unknown roles fail closed in Copilot instructions', () => {
  const prompt = buildAssistantSystemPrompt({ userRole: 'Unknown', data: baseData });
  assert.match(prompt, /role is not recognised/i);
  assert.match(prompt, /Do not disclose business data/i);
});
