import { Activity } from '../activities/activity.model.js';
import { Company } from '../companies/company.model.js';
import { IntentSnapshot } from './intent-snapshot.model.js';

export const INTENT_POINTS = Object.freeze({
  homepage: 5,
  product: 10,
  pricing: 20,
  brochure: 15,
  contact: 30,
  repeat_visit: 10
});

export const INTENT_HALF_LIFE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getIntentBand(score) {
  if (score >= 70) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
}

export function capIntentScore(currentScore, points) {
  return Math.min(100, Math.max(0, Number(currentScore || 0)) + Math.max(0, Number(points || 0)));
}

export function decayIntentPoints(points, ageDays, halfLifeDays = INTENT_HALF_LIFE_DAYS) {
  const value = Math.max(0, Number(points) || 0);
  const age = Math.max(0, Number(ageDays) || 0);
  const halfLife = Number(halfLifeDays);
  if (!Number.isFinite(halfLife) || halfLife <= 0) throw new RangeError('halfLifeDays must be a positive number');
  return value * (0.5 ** (age / halfLife));
}

export function calculateIntentBreakdown(totals = {}) {
  return Object.fromEntries(Object.entries(INTENT_POINTS).map(([eventType, pointsPerEvent]) => {
    const count = Math.max(0, Number(totals[`${eventType}Count`] || 0));
    const points = Math.max(0, Number(totals[`${eventType}Points`] ?? count * pointsPerEvent));
    return [eventType, { count, points: Number(points.toFixed(2)) }];
  }));
}

export async function recalculateCompanyIntent(companyId, now = new Date()) {
  const halfLifeMs = INTENT_HALF_LIFE_DAYS * DAY_MS;
  const [totals] = await Activity.aggregate([
    { $match: { companyId, contactId: { $ne: null } } },
    { $addFields: {
      ageMs: { $max: [0, { $subtract: [now, '$occurredAt'] }] },
      decayedPoints: {
        $multiply: [
          '$points',
          { $pow: [0.5, { $divide: [{ $max: [0, { $subtract: [now, '$occurredAt'] }] }, halfLifeMs] }] }
        ]
      }
    } },
    { $group: {
      _id: null,
      totalPoints: { $sum: '$decayedPoints' },
      homepageCount: { $sum: { $cond: [{ $eq: ['$eventType', 'homepage'] }, 1, 0] } },
      homepagePoints: { $sum: { $cond: [{ $eq: ['$eventType', 'homepage'] }, '$decayedPoints', 0] } },
      productCount: { $sum: { $cond: [{ $eq: ['$eventType', 'product'] }, 1, 0] } },
      productPoints: { $sum: { $cond: [{ $eq: ['$eventType', 'product'] }, '$decayedPoints', 0] } },
      pricingCount: { $sum: { $cond: [{ $eq: ['$eventType', 'pricing'] }, 1, 0] } },
      pricingPoints: { $sum: { $cond: [{ $eq: ['$eventType', 'pricing'] }, '$decayedPoints', 0] } },
      brochureCount: { $sum: { $cond: [{ $eq: ['$eventType', 'brochure'] }, 1, 0] } },
      brochurePoints: { $sum: { $cond: [{ $eq: ['$eventType', 'brochure'] }, '$decayedPoints', 0] } },
      contactCount: { $sum: { $cond: [{ $eq: ['$eventType', 'contact'] }, 1, 0] } },
      contactPoints: { $sum: { $cond: [{ $eq: ['$eventType', 'contact'] }, '$decayedPoints', 0] } },
      repeat_visitCount: { $sum: { $cond: [{ $eq: ['$eventType', 'repeat_visit'] }, 1, 0] } },
      repeat_visitPoints: { $sum: { $cond: [{ $eq: ['$eventType', 'repeat_visit'] }, '$decayedPoints', 0] } }
    } }
  ]);

  const breakdown = calculateIntentBreakdown(totals || {});
  // Persist intent scores at the same two-decimal precision used by the breakdown.
  // This avoids floating-point noise (for example 4.999999994 instead of 5).
  const calculated = Number(Math.min(100, Math.max(0, Number(totals?.totalPoints || 0))).toFixed(2));
  const band = getIntentBand(calculated);

  // Recompute from source events each time: scores must be allowed to decrease as events age.
  await Company.updateOne({ _id: companyId }, {
    $set: { intentScore: calculated, intentBand: band }
  });

  const company = await Company.findById(companyId).select('intentScore intentBand');
  if (!company) return null;

  const fingerprint = `${Object.entries(breakdown).map(([eventType, value]) => `${eventType}:${value.count}`).join('|')}|asOf:${Math.floor(now.getTime() / (60 * 60 * 1000))}`;
  try {
    await IntentSnapshot.updateOne(
      { companyId, fingerprint },
      { $set: { score: company.intentScore, band: company.intentBand, breakdown } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  return {
    intentScore: company.intentScore,
    intentBand: company.intentBand,
    breakdown,
    calculatedAt: now,
    halfLifeDays: INTENT_HALF_LIFE_DAYS
  };
}


export async function recalculateAllCompanyIntent(now = new Date(), batchSize = 100) {
  const cursor = Company.find({}).select('_id').lean().cursor();
  let batch = [];
  let processed = 0;
  for await (const company of cursor) {
    batch.push(company._id);
    if (batch.length >= batchSize) {
      await Promise.all(batch.map((id) => recalculateCompanyIntent(id, now)));
      processed += batch.length;
      batch = [];
    }
  }
  if (batch.length) {
    await Promise.all(batch.map((id) => recalculateCompanyIntent(id, now)));
    processed += batch.length;
  }
  return { processed, calculatedAt: now };
}
