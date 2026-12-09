import { env } from '../../config/env.js';
import { Company } from '../companies/company.model.js';
import { User } from '../users/user.model.js';
import { Activity } from './activity.model.js';
import { trackingEventSchema } from './activity.validation.js';
import { INTENT_POINTS } from '../intent/intent.service.js';
import { createNotification } from '../notifications/notification.service.js';

const TRACKING_EVENTS = ['homepage', 'product', 'pricing', 'brochure', 'contact', 'repeat_visit'];

function normalizeDomain(value) {
  return String(value || '').trim().toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
}

function getOriginDomain(req) {
  const origin = req.get('origin');
  if (!origin) return '';
  try {
    return normalizeDomain(new URL(origin).hostname);
  } catch {
    return '';
  }
}

async function resolveTrackingCompany(req, requestedDomain) {
  const originDomain = getOriginDomain(req);
  const payloadDomain = normalizeDomain(requestedDomain);

  if (originDomain && payloadDomain && originDomain !== payloadDomain) {
    return { error: 'TRACKING_DOMAIN_MISMATCH' };
  }

  const domain = originDomain || payloadDomain;
  if (domain && domain !== 'localhost' && domain !== '127.0.0.1') {
    const company = await Company.findOne({ domain });
    return company ? { company, siteDomain: domain } : { error: 'TRACKING_DOMAIN_NOT_REGISTERED' };
  }

  if (env.DEMO_COMPANY_ID && /^[a-f\d]{24}$/i.test(env.DEMO_COMPANY_ID)) {
    const company = await Company.findById(env.DEMO_COMPANY_ID);
    if (company) return { company, siteDomain: domain };
  }
  return { error: 'TRACKING_NOT_CONFIGURED' };
}

async function ensureRepeatBonus(companyId, visitorId, sessionId, pagePath, siteDomain) {
  const previousVisit = await Activity.exists({ companyId, visitorId, sessionId: { $ne: sessionId } });
  if (!previousVisit) return 0;

  const repeatKey = `repeat:${companyId}:${visitorId}:${sessionId}`;
  try {
    await Activity.create({
      companyId, siteDomain, visitorId, sessionId,
      eventType: 'repeat_visit', pagePath,
      points: INTENT_POINTS.repeat_visit,
      idempotencyKey: repeatKey
    });
    return INTENT_POINTS.repeat_visit;
  } catch (error) {
    if (error.code === 11000) return 0;
    throw error;
  }
}

async function syncIntentScore(companyId) {
  const [totals] = await Activity.aggregate([
    { $match: { companyId } },
    { $group: { _id: null, total: { $sum: '$points' } } }
  ]);
  const calculated = Math.min(100, totals?.total || 0);
  await Company.updateOne({ _id: companyId }, [
    { $set: { intentScore: { $max: [{ $ifNull: ['$intentScore', 0] }, calculated] } } },
    { $set: { intentBand: { $switch: { branches: [
      { case: { $gte: ['$intentScore', 70] }, then: 'High' },
      { case: { $gte: ['$intentScore', 40] }, then: 'Medium' }
    ], default: 'Low' } } } }
  ]);
  return Company.findById(companyId).select('intentScore intentBand');
}

export async function receiveTrackingEvent(req, res, next) {
  try {
    const parsed = trackingEventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Tracking event is invalid or consent is missing', details: parsed.error.issues } });
    }

    const resolved = await resolveTrackingCompany(req, parsed.data.siteDomain);
    if (resolved.error) {
      const status = resolved.error === 'TRACKING_DOMAIN_MISMATCH' ? 403 :
        resolved.error === 'TRACKING_DOMAIN_NOT_REGISTERED' ? 404 : 503;
      return res.status(status).json({
        error: { code: resolved.error, message: 'This website is not registered for MarketPulse tracking' }
      });
    }

    const { company, siteDomain } = resolved;
    const { visitorId, sessionId, eventType, pagePath } = parsed.data;
    const idempotencyKey = req.get('x-idempotency-key');
    if (!idempotencyKey || idempotencyKey.length > 120) {
      return res.status(400).json({ error: { code: 'IDEMPOTENCY_KEY_REQUIRED', message: 'A unique event idempotency key is required' } });
    }

    let duplicate = false;
    let pointsAdded = 0;
    const existing = await Activity.findOne({ idempotencyKey });
    if (existing) {
      const sameEvent = existing.companyId.toString() === company._id.toString() &&
        existing.visitorId === visitorId &&
        existing.sessionId === sessionId &&
        existing.eventType === eventType &&
        (existing.siteDomain || '') === siteDomain;
      if (!sameEvent) {
        return res.status(409).json({ error: { code: 'IDEMPOTENCY_KEY_REUSED', message: 'This idempotency key belongs to a different tracking event' } });
      }
      duplicate = true;
    } else {
      try {
        await Activity.create({
          companyId: company._id, siteDomain, visitorId, sessionId,
          eventType, pagePath, points: INTENT_POINTS[eventType], idempotencyKey
        });
        pointsAdded = INTENT_POINTS[eventType];
      } catch (error) {
        if (error.code === 11000) {
          const raced = await Activity.findOne({ idempotencyKey });
          const sameEvent = raced &&
            raced.companyId.toString() === company._id.toString() &&
            raced.visitorId === visitorId &&
            raced.sessionId === sessionId &&
            raced.eventType === eventType &&
            (raced.siteDomain || '') === siteDomain;
          if (!sameEvent) {
            return res.status(409).json({ error: { code: 'IDEMPOTENCY_KEY_REUSED', message: 'This idempotency key belongs to a different tracking event' } });
          }
          duplicate = true;
        } else {
          throw error;
        }
      }
    }

    const repeatBonus = await ensureRepeatBonus(company._id, visitorId, sessionId, pagePath, siteDomain);
    pointsAdded += repeatBonus;
    const updated = await syncIntentScore(company._id);
    if (company.intentBand !== 'High' && updated.intentBand === 'High') {
      await createNotification({
        userId: company.ownerId,
        type: 'high_intent',
        title: 'High-intent account detected',
        message: `${company.name} reached an intent score of ${updated.intentScore}.`,
        resourceType: 'Company',
        resourceId: company._id,
        dedupeKey: `high-intent:${company._id}`
      });
    }

    return res.status(202).json({
      data: { accepted: true, duplicate, pointsAdded, intentScore: updated.intentScore, intentBand: updated.intentBand }
    });
  } catch (error) {
    return next(error);
  }
}

async function visibleCompanyFilter(user, companyId) {
  if (['Admin', 'Marketing Manager'].includes(user.role)) return { _id: companyId };
  const owners = user.role === 'Sales Manager'
    ? [user._id, ...await User.find({ managerId: user._id, active: true }).distinct('_id')]
    : [user._id];
  return { _id: companyId, ownerId: { $in: owners } };
}

export async function listCompanyActivities(req, res, next) {
  try {
    const company = await Company.findOne(await visibleCompanyFilter(req.user, req.params.companyId)).select('_id name');
    if (!company) return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: 'Company not found' } });

    const filter = { companyId: company._id };
    if (req.query.eventType) {
      if (!TRACKING_EVENTS.includes(req.query.eventType)) {
        return res.status(400).json({ error: { code: 'INVALID_EVENT_FILTER', message: 'The requested activity event type is invalid' } });
      }
      filter.eventType = req.query.eventType;
    }
    if (req.query.visitorId) {
      const visitorId = String(req.query.visitorId);
      if (visitorId.length > 80) return res.status(400).json({ error: { code: 'INVALID_VISITOR_FILTER', message: 'Visitor filter is invalid' } });
      filter.visitorId = visitorId;
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
    const [data, total] = await Promise.all([
      Activity.find(filter).sort({ occurredAt: -1 }).skip((page - 1) * limit).limit(limit)
        .select('siteDomain visitorId sessionId eventType pagePath points occurredAt'),
      Activity.countDocuments(filter)
    ]);
    return res.json({ data, meta: { page, limit, total, pages: Math.ceil(total / limit), company } });
  } catch (error) {
    return next(error);
  }
}
