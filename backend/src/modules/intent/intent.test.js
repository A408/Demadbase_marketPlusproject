import test from 'node:test';
import assert from 'node:assert/strict';
import {
  capIntentScore, calculateIntentBreakdown, decayIntentPoints, getIntentBand,
  INTENT_HALF_LIFE_DAYS, INTENT_POINTS, recalculateCompanyIntent
} from './intent.service.js';
import { Activity } from '../activities/activity.model.js';
import { Company } from '../companies/company.model.js';
import { IntentSnapshot } from './intent-snapshot.model.js';

test('intent scoring rules match the documented point values', () => {
  assert.deepEqual(INTENT_POINTS, { homepage: 5, product: 10, pricing: 20, brochure: 15, contact: 30, repeat_visit: 10 });
});

test('intent score is capped and mapped to the correct band', () => {
  assert.equal(capIntentScore(95, 20), 100);
  assert.equal(capIntentScore(0, 5), 5);
  assert.equal(getIntentBand(39), 'Low');
  assert.equal(getIntentBand(40), 'Medium');
  assert.equal(getIntentBand(69), 'Medium');
  assert.equal(getIntentBand(70), 'High');
});

test('intent contributions decay by half every configured half-life', () => {
  assert.equal(INTENT_HALF_LIFE_DAYS, 30);
  assert.equal(decayIntentPoints(20, 0), 20);
  assert.equal(decayIntentPoints(20, 30), 10);
  assert.equal(decayIntentPoints(20, 60), 5);
  assert.equal(decayIntentPoints(20, 90), 2.5);
  assert.equal(decayIntentPoints(20, -10), 20);
  assert.equal(decayIntentPoints(-5, 30), 0);
  assert.throws(() => decayIntentPoints(10, 1, 0), RangeError);
});

test('intent breakdown reports event counts and their decayed point contributions', () => {
  const breakdown = calculateIntentBreakdown({
    homepageCount: 2, homepagePoints: 4.25,
    productCount: 1, productPoints: 5,
    pricingCount: 1, pricingPoints: 10,
    brochureCount: 1, brochurePoints: 7.5,
    contactCount: 1, contactPoints: 15,
    repeat_visitCount: 3, repeat_visitPoints: 7.5
  });
  assert.deepEqual(breakdown.homepage, { count: 2, points: 4.25 });
  assert.deepEqual(breakdown.product, { count: 1, points: 5 });
  assert.deepEqual(breakdown.pricing, { count: 1, points: 10 });
  assert.deepEqual(breakdown.brochure, { count: 1, points: 7.5 });
  assert.deepEqual(breakdown.contact, { count: 1, points: 15 });
  assert.deepEqual(breakdown.repeat_visit, { count: 3, points: 7.5 });
});

test('intent recalculation applies event-age decay and allows a score to decrease', async () => {
  const originals = {
    aggregate: Activity.aggregate,
    updateOne: Company.updateOne,
    findById: Company.findById,
    snapshotUpdate: IntentSnapshot.updateOne
  };
  const companyId = '507f1f77bcf86cd799439011';
  const now = new Date('2026-12-13T00:00:00.000Z');
  let pipeline;
  let update;
  let snapshot;
  try {
    Activity.aggregate = async (value) => {
      pipeline = value;
      return [{
        totalPoints: 32.5,
        homepageCount: 2, homepagePoints: 5,
        productCount: 1, productPoints: 5,
        pricingCount: 1, pricingPoints: 10,
        brochureCount: 0, brochurePoints: 0,
        contactCount: 0, contactPoints: 0,
        repeat_visitCount: 1, repeat_visitPoints: 12.5
      }];
    };
    Company.updateOne = async (filter, value) => {
      assert.equal(filter._id, companyId);
      update = value;
      return { modifiedCount: 1 };
    };
    Company.findById = () => ({ select: async () => ({ intentScore: 32.5, intentBand: 'Low' }) });
    IntentSnapshot.updateOne = async (filter, value, options) => { snapshot = { ...filter, ...value.$set, options }; return value; };

    const result = await recalculateCompanyIntent(companyId, now);
    assert.deepEqual(pipeline[0], { $match: { companyId, contactId: { $ne: null } } });
    assert.equal(pipeline[1].$addFields.decayedPoints.$multiply[0], '$points');
    assert.equal(update.$set.intentScore, 32.5);
    assert.equal(update.$set.intentBand, 'Low');
    assert.equal(result.intentScore, 32.5);
    assert.equal(result.halfLifeDays, 30);
    assert.equal(result.calculatedAt, now);
    assert.deepEqual(snapshot.breakdown.homepage, { count: 2, points: 5 });
    assert.equal(snapshot.options.upsert, true);
    assert.match(snapshot.fingerprint, /asOf:/);
  } finally {
    Activity.aggregate = originals.aggregate;
    Company.updateOne = originals.updateOne;
    Company.findById = originals.findById;
    IntentSnapshot.updateOne = originals.snapshotUpdate;
  }
});

test('intent recalculation treats duplicate snapshot keys as already recorded', async () => {
  const originals = {
    aggregate: Activity.aggregate,
    updateOne: Company.updateOne,
    findById: Company.findById,
    snapshotUpdate: IntentSnapshot.updateOne
  };
  try {
    Activity.aggregate = async () => [{ totalPoints: 5, homepageCount: 1, homepagePoints: 5 }];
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
