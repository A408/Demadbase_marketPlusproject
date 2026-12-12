import test from 'node:test';
import assert from 'node:assert/strict';
import { capIntentScore, calculateIntentBreakdown, getIntentBand, INTENT_POINTS, recalculateCompanyIntent } from './intent.service.js';
import { Activity } from '../activities/activity.model.js';
import { Company } from '../companies/company.model.js';
import { IntentSnapshot } from './intent-snapshot.model.js';

test('intent scoring rules match the documented point values',()=>{
  assert.deepEqual(INTENT_POINTS,{homepage:5,product:10,pricing:20,brochure:15,contact:30,repeat_visit:10});
});
test('intent score is capped and mapped to the correct band',()=>{
  assert.equal(capIntentScore(95,20),100);
  assert.equal(capIntentScore(0,5),5);
  assert.equal(getIntentBand(39),'Low');
  assert.equal(getIntentBand(40),'Medium');
  assert.equal(getIntentBand(69),'Medium');
  assert.equal(getIntentBand(70),'High');
});

test('intent breakdown explains counts and points for every event type', () => {
  const breakdown = calculateIntentBreakdown({
    homepageCount: 2,
    productCount: 1,
    pricingCount: 1,
    brochureCount: 1,
    contactCount: 1,
    repeat_visitCount: 3
  });
  assert.deepEqual(breakdown.homepage, { count: 2, points: 10 });
  assert.deepEqual(breakdown.product, { count: 1, points: 10 });
  assert.deepEqual(breakdown.pricing, { count: 1, points: 20 });
  assert.deepEqual(breakdown.brochure, { count: 1, points: 15 });
  assert.deepEqual(breakdown.contact, { count: 1, points: 30 });
  assert.deepEqual(breakdown.repeat_visit, { count: 3, points: 30 });
});

test('intent recalculation atomically protects the maximum score and upserts a unique snapshot', async () => {
  const originals = {
    aggregate: Activity.aggregate,
    updateOne: Company.updateOne,
    findById: Company.findById,
    snapshotUpdate: IntentSnapshot.updateOne
  };
  const companyId = '507f1f77bcf86cd799439011';
  let updatePipeline;
  let aggregatePipeline;
  let snapshotFilter;
  let snapshotUpdate;
  let snapshotOptions;
  try {
    Activity.aggregate = async (pipeline) => {
      aggregatePipeline = pipeline;
      return [{
      totalPoints: 60,
      homepageCount: 2,
      productCount: 1,
      pricingCount: 2,
      brochureCount: 0,
      contactCount: 0,
      repeat_visitCount: 0
    }];
    };
    Company.updateOne = async (filter, pipeline) => {
      assert.equal(filter._id, companyId);
      updatePipeline = pipeline;
      return { modifiedCount: 1 };
    };
    Company.findById = () => ({ select: async () => ({ intentScore: 60, intentBand: 'Medium' }) });
    IntentSnapshot.updateOne = async (filter, update, options) => {
      snapshotFilter = filter;
      snapshotUpdate = update;
      snapshotOptions = options;
      return { upsertedCount: 1 };
    };

    const result = await recalculateCompanyIntent(companyId);
    assert.deepEqual(aggregatePipeline[0], { $match: { companyId, contactId: { $ne: null } } });
    assert.equal(result.intentScore, 60);
    assert.equal(result.intentBand, 'Medium');
    assert.deepEqual(result.breakdown.pricing, { count: 2, points: 40 });
    assert.ok(JSON.stringify(updatePipeline).includes('$max'));
    assert.equal(snapshotFilter.companyId, companyId);
    assert.match(snapshotFilter.fingerprint, /homepage:2/);
    assert.equal(snapshotOptions.upsert, true);
    assert.equal(snapshotUpdate.$setOnInsert.score, 60);
    assert.equal(snapshotUpdate.$setOnInsert.band, 'Medium');
  } finally {
    Activity.aggregate = originals.aggregate;
    Company.updateOne = originals.updateOne;
    Company.findById = originals.findById;
    IntentSnapshot.updateOne = originals.snapshotUpdate;
  }
});

test('intent snapshot duplicate-key races are treated as an already-recorded snapshot', async () => {
  const originals = {
    aggregate: Activity.aggregate,
    updateOne: Company.updateOne,
    findById: Company.findById,
    snapshotUpdate: IntentSnapshot.updateOne
  };
  try {
    Activity.aggregate = async (pipeline) => {
      assert.deepEqual(pipeline[0], { $match: { companyId: '507f1f77bcf86cd799439011', contactId: { $ne: null } } });
      return [{ totalPoints: 5, homepageCount: 1 }];
    };
    Company.updateOne = async () => ({ modifiedCount: 1 });
    Company.findById = () => ({ select: async () => ({ intentScore: 5, intentBand: 'Low' }) });
    IntentSnapshot.updateOne = async () => { const error = new Error('duplicate'); error.code = 11000; throw error; };
    const result = await recalculateCompanyIntent('507f1f77bcf86cd799439011');
    assert.equal(result.intentScore, 5);
  } finally {
    Activity.aggregate = originals.aggregate;
    Company.updateOne = originals.updateOne;
    Company.findById = originals.findById;
    IntentSnapshot.updateOne = originals.snapshotUpdate;
  }
});
