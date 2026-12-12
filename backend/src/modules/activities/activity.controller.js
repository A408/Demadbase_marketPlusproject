import { createHash } from 'node:crypto';
import { Company } from '../companies/company.model.js';
import { Contact } from '../contacts/contact.model.js';
import { User } from '../users/user.model.js';
import { hashTrackingToken } from '../contacts/tracking-token.js';
import { Activity } from './activity.model.js';
import { trackingEventSchema } from './activity.validation.js';
import { INTENT_POINTS, recalculateCompanyIntent } from '../intent/intent.service.js';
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

async function resolveTrackingContact(req, trackingToken, requestedDomain) {
  const originDomain = getOriginDomain(req);
  const payloadDomain = normalizeDomain(requestedDomain);

  if (!originDomain) return { error: 'TRACKING_ORIGIN_REQUIRED' };
  if (payloadDomain && payloadDomain !== originDomain) return { error: 'TRACKING_DOMAIN_MISMATCH' };

  const contact = await Contact.findOne({
    trackingTokenHash: hashTrackingToken(trackingToken),
    trackingTokenRevokedAt: null
  });
  if (!contact) return { error: 'INVALID_TRACKING_TOKEN' };

  const company = await Company.findById(contact.companyId);
  if (!company) return { error: 'INVALID_TRACKING_TOKEN' };

  const registeredDomain = normalizeDomain(company.domain);
  if (registeredDomain && registeredDomain !== originDomain) {
    return { error: 'TRACKING_DOMAIN_MISMATCH' };
  }

  return { contact, company, siteDomain: originDomain };
}

async function ensureRepeatBonus(companyId, contactId, visitorId, sessionId, pagePath, siteDomain) {
  const previousVisit = await Activity.exists({
    companyId, contactId, visitorId, sessionId: { $ne: sessionId }
  });
  if (!previousVisit) return 0;

  const repeatDigest = createHash('sha256')
    .update([companyId, contactId, visitorId, sessionId].map((value) => String(value)).join(':'))
    .digest('hex');
  try {
    await Activity.create({
      companyId, contactId, siteDomain, visitorId, sessionId,
      eventType: 'repeat_visit', pagePath,
      points: INTENT_POINTS.repeat_visit,
      idempotencyKey: `repeat:${repeatDigest}`
    });
    return INTENT_POINTS.repeat_visit;
  } catch (error) {
    if (error.code === 11000) return 0;
    throw error;
  }
}

export async function receiveTrackingEvent(req, res, next) {
  try {
    const parsed = trackingEventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Tracking event is invalid or consent is missing', details: parsed.error.issues } });
    }

    const idempotencyKey = req.get('x-idempotency-key');
    if (!idempotencyKey || idempotencyKey.length > 120) {
      return res.status(400).json({ error: { code: 'IDEMPOTENCY_KEY_REQUIRED', message: 'A unique event idempotency key is required' } });
    }

    // Without a per-contact token, the event remains anonymous and never changes prospect intent.
    if (!parsed.data.trackingToken) {
      return res.status(202).json({ data: { accepted: false, anonymous: true, reason: 'CONTACT_TOKEN_REQUIRED' } });
    }

    const resolved = await resolveTrackingContact(req, parsed.data.trackingToken, parsed.data.siteDomain);
    if (resolved.error) {
      const status = resolved.error === 'TRACKING_DOMAIN_MISMATCH' ? 403 :
        resolved.error === 'TRACKING_ORIGIN_REQUIRED' ? 400 : 404;
      return res.status(status).json({
        error: { code: resolved.error, message: 'This tracked link is invalid for this website' }
      });
    }

    const { contact, company, siteDomain } = resolved;
    const { visitorId, sessionId, eventType, pagePath } = parsed.data;
    let duplicate = false;
    let pointsAdded = 0;
    const existing = await Activity.findOne({ idempotencyKey });
    if (existing) {
      const sameEvent = existing.companyId.toString() === company._id.toString() &&
        String(existing.contactId || '') === contact._id.toString() &&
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
          companyId: company._id, contactId: contact._id, siteDomain, visitorId, sessionId,
          eventType, pagePath, points: INTENT_POINTS[eventType], idempotencyKey
        });
        pointsAdded = INTENT_POINTS[eventType];
      } catch (error) {
        if (error.code === 11000) {
          const raced = await Activity.findOne({ idempotencyKey });
          const sameEvent = raced &&
            raced.companyId.toString() === company._id.toString() &&
            String(raced.contactId || '') === contact._id.toString() &&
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

    const repeatBonus = await ensureRepeatBonus(company._id, contact._id, visitorId, sessionId, pagePath, siteDomain);
    pointsAdded += repeatBonus;
    const updated = await recalculateCompanyIntent(company._id);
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
      data: { accepted: true, anonymous: false, duplicate, contactId: contact._id, pointsAdded, intentScore: updated.intentScore, intentBand: updated.intentBand, breakdown: updated.breakdown }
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
    if (req.query.contactId) filter.contactId = req.query.contactId;

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
    const [data, total] = await Promise.all([
      Activity.find(filter).sort({ occurredAt: -1 }).skip((page - 1) * limit).limit(limit)
        .select('contactId siteDomain visitorId sessionId eventType pagePath points occurredAt'),
      Activity.countDocuments(filter)
    ]);
    return res.json({ data, meta: { page, limit, total, pages: Math.ceil(total / limit), company } });
  } catch (error) {
    return next(error);
  }
}
