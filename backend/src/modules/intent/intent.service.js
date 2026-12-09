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
