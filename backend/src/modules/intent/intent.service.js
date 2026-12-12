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

export function getIntentBand(score) {
  if (score >= 70) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
}

export function capIntentScore(currentScore, points) {
  return Math.min(100, Math.max(0, Number(currentScore || 0)) + Math.max(0, Number(points || 0)));
}

export function calculateIntentBreakdown(totals = {}) {
  return Object.fromEntries(Object.entries(INTENT_POINTS).map(([eventType, pointsPerEvent]) => {
    const count = Math.max(0, Number(totals[`${eventType}Count`] || 0));
    return [eventType, { count, points: count * pointsPerEvent }];
  }));
}

export async function recalculateCompanyIntent(companyId) {
  const [totals] = await Activity.aggregate([
    { $match: { companyId, contactId: { $ne: null } } },
    { $group: {
      _id: null,
      totalPoints: { $sum: '$points' },
      homepageCount: { $sum: { $cond: [{ $eq: ['$eventType', 'homepage'] }, 1, 0] } },
      productCount: { $sum: { $cond: [{ $eq: ['$eventType', 'product'] }, 1, 0] } },
      pricingCount: { $sum: { $cond: [{ $eq: ['$eventType', 'pricing'] }, 1, 0] } },
      brochureCount: { $sum: { $cond: [{ $eq: ['$eventType', 'brochure'] }, 1, 0] } },
      contactCount: { $sum: { $cond: [{ $eq: ['$eventType', 'contact'] }, 1, 0] } },
      repeat_visitCount: { $sum: { $cond: [{ $eq: ['$eventType', 'repeat_visit'] }, 1, 0] } }
    } }
  ]);

  const breakdown = calculateIntentBreakdown(totals || {});
  const calculated = capIntentScore(0, totals?.totalPoints || 0);
  const band = getIntentBand(calculated);

  // $max prevents two concurrent event requests from overwriting a higher score
  // with a stale aggregate calculated before the other request completed.
  await Company.updateOne({ _id: companyId }, [
    { $set: { intentScore: { $max: [{ $ifNull: ['$intentScore', 0] }, calculated] } } },
    { $set: { intentBand: { $switch: { branches: [
      { case: { $gte: ['$intentScore', 70] }, then: 'High' },
      { case: { $gte: ['$intentScore', 40] }, then: 'Medium' }
    ], default: 'Low' } } } }
  ], { updatePipeline: true });

  const company = await Company.findById(companyId).select('intentScore intentBand');
  if (!company) return null;

  const fingerprint = Object.entries(breakdown)
    .map(([eventType, value]) => `${eventType}:${value.count}`)
    .join('|');
  try {
    await IntentSnapshot.updateOne(
      { companyId, fingerprint },
      { $setOnInsert: { companyId, fingerprint, score: company.intentScore, band: company.intentBand, breakdown } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  return { intentScore: company.intentScore, intentBand: company.intentBand, breakdown };
}
