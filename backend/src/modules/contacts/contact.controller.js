import { Contact } from './contact.model.js';
import { createTrackingToken, hashTrackingToken } from './tracking-token.js';
import { Company } from '../companies/company.model.js';
import { Lead } from '../leads/lead.model.js';
import { User } from '../users/user.model.js';
import { contactSchema, updateContactSchema } from './contact.validation.js';

async function visibleCompanies(user) {
  if (['Admin', 'Marketing Manager'].includes(user.role)) return null;
  const owners = user.role === 'Sales Manager'
    ? [user._id, ...await User.find({ managerId: user._id, active: true }).distinct('_id')]
    : [user._id];
  return Company.find({ ownerId: { $in: owners } }).distinct('_id');
}

function normalizeContactDomain(value) {
  const raw = String(value || '').trim().toLowerCase();
  let domain = raw;
  try {
    if (raw.includes('://')) domain = new URL(raw).hostname;
  } catch {
    return raw;
  }
  if (domain.startsWith('www.')) domain = domain.slice(4);
  if (domain.endsWith('.')) domain = domain.slice(0, -1);
  return domain;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listContacts(req, res, next) {
  try {
    const ids = await visibleCompanies(req.user);
    const filter = ids ? { companyId: { $in: ids } } : {};

    if (req.query.companyId) {
      if (ids && !ids.some((id) => id.toString() === String(req.query.companyId))) {
        return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: 'Company not found' } });
      }
      filter.companyId = req.query.companyId;
    }

    if (req.query.q !== undefined) {
      const query = String(req.query.q).trim();
      if (query.length > 100) {
        return res.status(400).json({ error: { code: 'INVALID_SEARCH', message: 'Search text must be 100 characters or fewer' } });
      }
      if (query) {
        const safeQuery = new RegExp(escapeRegex(query), 'i');
        filter.$or = [
          { firstName: safeQuery },
          { lastName: safeQuery },
          { email: safeQuery },
          { title: safeQuery }
        ];
      }
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const [data, total] = await Promise.all([
      Contact.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).populate('companyId', 'name domain'),
      Contact.countDocuments(filter)
    ]);
    return res.json({ data, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    return next(error);
  }
}

export async function getContact(req, res, next) {
  try {
    const ids = await visibleCompanies(req.user);
    const filter = { _id: req.params.id, ...(ids ? { companyId: { $in: ids } } : {}) };
    const contact = await Contact.findOne(filter).populate('companyId', 'name domain');
    if (!contact) return res.status(404).json({ error: { code: 'CONTACT_NOT_FOUND', message: 'Contact not found' } });

    const [leads, leadCount] = await Promise.all([
      Lead.find({ contactId: contact._id })
        .sort({ updatedAt: -1 })
        .limit(50)
        .populate('companyId', 'name domain')
        .populate('ownerId', 'name email'),
      Lead.countDocuments({ contactId: contact._id })
    ]);
    return res.json({ data: { contact, leads, summary: { leads: leadCount } } });
  } catch (error) {
    return next(error);
  }
}

export async function createContact(req, res, next) {
  try {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Contact details are invalid', details: parsed.error.issues } });
    }
    const ids = await visibleCompanies(req.user);
    if (ids && !ids.some((id) => id.toString() === parsed.data.companyId)) {
      return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: 'Company not found' } });
    }
    const company = await Company.findById(parsed.data.companyId);
    if (!company) return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: 'Company not found' } });

    if (parsed.data.email) {
      const duplicate = await Contact.exists({ companyId: company._id, email: parsed.data.email });
      if (duplicate) {
        return res.status(409).json({ error: { code: 'DUPLICATE_CONTACT_EMAIL', message: 'A contact with this email already exists for this company' } });
      }
    }

    const contact = await Contact.create(parsed.data);
    return res.status(201).json({ data: contact });
  } catch (error) {
    return next(error);
  }
}

export async function updateContact(req, res, next) {
  try {
    const parsed = updateContactSchema.safeParse(req.body);
    if (!parsed.success || Object.keys(parsed.data || {}).length === 0) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide valid contact fields', details: parsed.error?.issues || [] } });
    }

    const ids = await visibleCompanies(req.user);
    const filter = { _id: req.params.id, ...(ids ? { companyId: { $in: ids } } : {}) };
    const current = await Contact.findOne(filter);
    if (!current) return res.status(404).json({ error: { code: 'CONTACT_NOT_FOUND', message: 'Contact not found' } });

    if (parsed.data.email && parsed.data.email !== current.email) {
      const duplicate = await Contact.exists({
        companyId: current.companyId,
        email: parsed.data.email,
        _id: { $ne: current._id }
      });
      if (duplicate) {
        return res.status(409).json({ error: { code: 'DUPLICATE_CONTACT_EMAIL', message: 'A contact with this email already exists for this company' } });
      }
    }

    Object.assign(current, parsed.data);
    await current.save();
    return res.json({ data: current });
  } catch (error) {
    return next(error);
  }
}

export async function deleteContact(req, res, next) {
  try {
    const ids = await visibleCompanies(req.user);
    const filter = { _id: req.params.id, ...(ids ? { companyId: { $in: ids } } : {}) };
    const contact = await Contact.findOne(filter);
    if (!contact) return res.status(404).json({ error: { code: 'CONTACT_NOT_FOUND', message: 'Contact not found' } });

    const hasLeads = await Lead.exists({ contactId: contact._id });
    if (hasLeads) {
      return res.status(409).json({ error: { code: 'CONTACT_HAS_LEADS', message: 'This contact is linked to leads. Remove the lead association before deleting the contact.' } });
    }

    await contact.deleteOne();
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
}


export async function createContactTrackingToken(req, res, next) {
  try {
    const ids = await visibleCompanies(req.user);
    const filter = { _id: req.params.id, ...(ids ? { companyId: { $in: ids } } : {}) };
    const contact = await Contact.findOne(filter);
    if (!contact) return res.status(404).json({ error: { code: 'CONTACT_NOT_FOUND', message: 'Contact not found' } });
    const company = await Company.findById(contact.companyId);
    if (!company) return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: 'Company not found' } });
    if (!normalizeContactDomain(company.domain)) {
      return res.status(409).json({ error: { code: 'COMPANY_DOMAIN_REQUIRED', message: 'Add the company website domain before creating a tracking link' } });
    }

    const token = createTrackingToken();
    const createdAt = new Date();
    contact.trackingTokenHash = hashTrackingToken(token);
    contact.trackingTokenCreatedAt = createdAt;
    contact.trackingTokenRevokedAt = null;
    await contact.save();

    // The raw token is shown once. Only its hash is stored in MongoDB.
    return res.status(201).json({ data: { token, createdAt } });
  } catch (error) {
    return next(error);
  }
}

export async function revokeContactTrackingToken(req, res, next) {
  try {
    const ids = await visibleCompanies(req.user);
    const filter = { _id: req.params.id, ...(ids ? { companyId: { $in: ids } } : {}) };
    const contact = await Contact.findOne(filter).select('+trackingTokenHash');
    if (!contact) return res.status(404).json({ error: { code: 'CONTACT_NOT_FOUND', message: 'Contact not found' } });

    const revoked = Boolean(contact.trackingTokenHash && !contact.trackingTokenRevokedAt);
    contact.trackingTokenHash = undefined;
    contact.trackingTokenRevokedAt = new Date();
    await contact.save();

    return res.json({ data: { revoked, revokedAt: contact.trackingTokenRevokedAt } });
  } catch (error) {
    return next(error);
  }
}
