import test from 'node:test';
import assert from 'node:assert/strict';
import { Campaign } from './campaign.model.js';
import { CampaignAccount } from './campaign-account.model.js';
import { Company } from '../companies/company.model.js';
import { previewCampaignAudience, campaignSummary, updateCampaignAccount } from './campaign.controller.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('audience preview applies campaign rules and returns eligible count and sample', async () => {
  const originalCampaignFindById = Campaign.findById;
  const originalCompanyCount = Company.countDocuments;
  const originalCompanyFind = Company.find;
  const campaignId = '507f1f77bcf86cd799439011';
  const sample = [{ name: 'Acme', intentBand: 'High' }];
  let companyFilter;
  try {
    Campaign.findById = async () => ({ _id: campaignId, audienceRules: { industry: 'Software', intentBand: 'High', lifecycle: 'Prospect' } });
    Company.countDocuments = async (filter) => {
      companyFilter = filter;
      return 12;
    };
    Company.find = (filter) => {
      companyFilter = filter;
      return {
        sort() { return this; },
        limit() { return this; },
        select: async () => sample
      };
    };
    const res = response();
    await previewCampaignAudience({ params: { id: campaignId } }, res, (error) => { throw error; });
    assert.deepEqual(companyFilter, { industry: 'Software', lifecycle: 'Prospect', intentBand: 'High' });
    assert.equal(res.body.data.eligibleCount, 12);
    assert.equal(res.body.data.sample, sample);
  } finally {
    Campaign.findById = originalCampaignFindById;
    Company.countDocuments = originalCompanyCount;
    Company.find = originalCompanyFind;
  }
});

test('campaign summary reports response rate, conversion rate and attributed revenue', async () => {
  const originalCampaignFindById = Campaign.findById;
  const originalAggregate = CampaignAccount.aggregate;
  const campaignId = '507f1f77bcf86cd799439011';
  try {
    Campaign.findById = async () => ({ _id: campaignId, budget: 100000, status: 'Active' });
    CampaignAccount.aggregate = async () => [{
      totalAccounts: 10,
      targeted: 2,
      engaged: 3,
      responded: 2,
      converted: 3,
      suppressed: 0,
      attributedRevenue: 75000
    }];
    const res = response();
    await campaignSummary({ params: { id: campaignId } }, res, (error) => { throw error; });
    assert.equal(res.body.data.totalAccounts, 10);
    assert.equal(res.body.data.responseRate, 50);
    assert.equal(res.body.data.conversionRate, 30);
    assert.equal(res.body.data.attributedRevenue, 75000);
    assert.equal(res.body.data.byStatus.Converted, 3);
  } finally {
    Campaign.findById = originalCampaignFindById;
    CampaignAccount.aggregate = originalAggregate;
  }
});

test('campaign account conversion stores conversion date and attributed revenue', async () => {
  const originalFindOneAndUpdate = CampaignAccount.findOneAndUpdate;
  let filter;
  let update;
  const item = { status: 'Converted', attributedRevenue: 25000 };
  try {
    CampaignAccount.findOneAndUpdate = async (query, updateDoc) => {
      filter = query;
      update = updateDoc;
      return item;
    };
    const res = response();
    await updateCampaignAccount({
      params: { id: '507f1f77bcf86cd799439011', companyId: '507f1f77bcf86cd799439022' },
      body: { status: 'Converted', attributedRevenue: 25000, result: 'New customer' }
    }, res, (error) => { throw error; });
    assert.equal(filter.campaignId, '507f1f77bcf86cd799439011');
    assert.equal(update.$set.status, 'Converted');
    assert.equal(update.$set.attributedRevenue, 25000);
    assert.ok(update.$set.convertedAt instanceof Date);
    assert.equal(res.body.data, item);
  } finally {
    CampaignAccount.findOneAndUpdate = originalFindOneAndUpdate;
  }
});
