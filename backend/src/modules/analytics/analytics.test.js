import test from 'node:test';
import assert from 'node:assert/strict';
import { buildActivityTrend, buildCampaignPerformance, buildLeadPipeline, percentage } from './analytics.service.js';

test('analytics percentage handles empty totals and rounds to one decimal place', () => {
  assert.equal(percentage(2, 0), 0);
  assert.equal(percentage(1, 3), 33.3);
});

test('lead pipeline formatter preserves stage counts and values', () => {
  assert.deepEqual(buildLeadPipeline([{ _id: 'Qualified', count: 3, value: 45000 }]), [
    { stage: 'Qualified', count: 3, value: 45000 }
  ]);
});

test('activity trend fills missing dates with zero counts', () => {
  const now = new Date('2026-12-09T12:00:00.000Z');
  const trend = buildActivityTrend([{ _id: '2026-12-08', count: 4 }], 3, now);
  assert.deepEqual(trend, [
    { date: '2026-12-07', count: 0 },
    { date: '2026-12-08', count: 4 },
    { date: '2026-12-09', count: 0 }
  ]);
});

test('campaign performance formatter includes zeroes for campaigns without outcomes', () => {
  const campaigns = [{ _id: 'c1', name: 'Campaign 1', status: 'Active' }, { _id: 'c2', name: 'Campaign 2', status: 'Draft' }];
  const grouped = [{ _id: 'c1', totalAccounts: 10, responses: 4, conversions: 2, attributedRevenue: 50000 }];
  const result = buildCampaignPerformance(campaigns, grouped);
  assert.equal(result[0].conversions, 2);
  assert.equal(result[0].attributedRevenue, 50000);
  assert.equal(result[1].totalAccounts, 0);
});
