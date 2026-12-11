import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCampaignAudienceFilter, isFollowUpEligible } from '../../src/modules/automation/automation.service.js';

test('follow-up eligibility only includes stale New and Contacted leads', () => {
  const now = new Date('2026-12-11T12:00:00.000Z');
  assert.equal(isFollowUpEligible({ status: 'New', updatedAt: new Date('2026-12-10T11:59:00.000Z') }, now), true);
  assert.equal(isFollowUpEligible({ status: 'Contacted', updatedAt: new Date('2026-12-11T11:00:00.000Z') }, now), false);
  assert.equal(isFollowUpEligible({ status: 'Converted', updatedAt: new Date('2026-12-10T00:00:00.000Z') }, now), false);
});

test('campaign audience filters only include configured rules', () => {
  assert.deepEqual(buildCampaignAudienceFilter({ industry: 'Technology', intentBand: 'High' }), {
    industry: 'Technology', intentBand: 'High'
  });
  assert.deepEqual(buildCampaignAudienceFilter({}), {});
});
