import { Lead } from './lead.model.js';
import { Company } from '../companies/company.model.js';
import { Contact } from '../contacts/contact.model.js';
import { User } from '../users/user.model.js';
import { createLeadSchema, updateLeadSchema, updateLeadStatusSchema } from './lead.validation.js';
import { canTransitionLead } from './lead.service.js';
import { createNotification } from '../notifications/notification.service.js';

const LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Converted', 'Lost'];

async function ownerIdsFor(user) {
  if (user.role === 'Admin') return null;
  if (user.role === 'Sales Manager') {
    return [user._id, ...await User.find({ managerId: user._id, active: true }).distinct('_id')];
  }
  return [user._id];
}

async function canSeeCompany(user, companyId) {
  if (user.role === 'Admin') return Boolean(await Company.exists({ _id: companyId }));
  if (user.role === 'Marketing Manager') return false;
  const owners = await ownerIdsFor(user);
  return Boolean(await Company.exists({ _id: companyId, ownerId: { $in: owners } }));
}

async function resolveLeadOwner(user, requestedOwnerId) {
  const targetId = requestedOwnerId || (user.role === 'Admin' ? null : user._id.toString());
  if (!targetId) return { error: 'ASSIGNEE_REQUIRED' };

  const target = await User.findOne({ _id: targetId, active: true });
  if (!target) return { error: 'ASSIGNEE_NOT_FOUND' };
  if (!['Sales Manager', 'Sales Representative'].includes(target.role)) return { error: 'INVALID_ASSIGNEE_ROLE' };

  const scope = await ownerIdsFor(user);
  if (scope && !scope.some((id) => id.toString() === target._id.toString())) return { error: 'ASSIGNMENT_FORBIDDEN' };
  return { owner: target };
}

function assignmentError(res, code) {
  const forbidden = code === 'ASSIGNMENT_FORBIDDEN';
  const status = forbidden ? 403 : code === 'ASSIGNEE_NOT_FOUND' ? 404 : 400;
  const messages = {
    ASSIGNEE_REQUIRED: 'Select a Sales Manager or Sales Representative to own this lead',
    ASSIGNEE_NOT_FOUND: 'The selected lead owner is not available',
    INVALID_ASSIGNEE_ROLE: 'Leads can only be assigned to Sales Managers or Sales Representatives',
    ASSIGNMENT_FORBIDDEN: 'You cannot assign leads outside your team'
  };
  return res.status(status).json({ error: { code, message: messages[code] } });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getLeadAssignees(req, res, next) {
  try {
    const scope = await ownerIdsFor(req.user);
    const filter = {
      active: true,
      role: { $in: ['Sales Manager', 'Sales Representative'] },
      ...(scope ? { _id: { $in: scope } } : {})
    };
    const data = await User.find(filter).select('name email role').sort({ name: 1 });
    return res.json({ data });
  } catch (error) {
    return next(error);
  }
}

export async function listLeads(req, res, next) {
  try {
    const owners = await ownerIdsFor(req.user);
    const filter = owners ? { ownerId: { $in: owners } } : {};

    if (req.query.status) {
      if (!LEAD_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ error: { code: 'INVALID_STATUS_FILTER', message: 'The requested lead status is invalid' } });
      }
      filter.status = req.query.status;
    }
    if (req.query.companyId) {
      if (!/^[a-f\d]{24}$/i.test(String(req.query.companyId))) {
        return res.status(400).json({ error: { code: 'INVALID_COMPANY_FILTER', message: 'The company filter is invalid' } });
      }
      filter.companyId = req.query.companyId;
    }
    if (req.query.q !== undefined) {
      const query = String(req.query.q).trim();
      if (query.length > 100) return res.status(400).json({ error: { code: 'INVALID_SEARCH', message: 'Search text must be 100 characters or fewer' } });
      if (query) {
        const pattern = new RegExp(escapeRegex(query), 'i');
        const [companyIds, contactIds] = await Promise.all([
          Company.find({ name: pattern }).distinct('_id'),
          Contact.find({ $or: [{ firstName: pattern }, { lastName: pattern }, { email: pattern }] }).distinct('_id')
        ]);
        filter.$or = [{ notes: pattern }, { companyId: { $in: companyIds } }, { contactId: { $in: contactIds } }];
      }
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const [data, total] = await Promise.all([
      Lead.find(filter)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('companyId', 'name domain')
        .populate('contactId', 'firstName lastName email')
        .populate('ownerId', 'name email'),
      Lead.countDocuments(filter)
    ]);
    return res.json({ data, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    return next(error);
  }
}

export async function getLead(req, res, next) {
  try {
    const owners = await ownerIdsFor(req.user);
    const filter = { _id: req.params.id, ...(owners ? { ownerId: { $in: owners } } : {}) };
    const lead = await Lead.findOne(filter)
      .populate('companyId', 'name domain industry')
      .populate('contactId', 'firstName lastName email phone title')
      .populate('ownerId', 'name email role')
      .populate('statusHistory.changedBy', 'name');
    if (!lead) return res.status(404).json({ error: { code: 'LEAD_NOT_FOUND', message: 'Lead not found' } });
    return res.json({ data: lead });
  } catch (error) {
    return next(error);
  }
}

export async function createLead(req, res, next) {
  try {
    const parsed = createLeadSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Lead details are invalid', details: parsed.error.issues } });
    if (!await canSeeCompany(req.user, parsed.data.companyId)) {
      return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: 'Company not found' } });
    }
    if (parsed.data.contactId) {
      const contact = await Contact.findOne({ _id: parsed.data.contactId, companyId: parsed.data.companyId });
      if (!contact) return res.status(400).json({ error: { code: 'INVALID_CONTACT', message: 'Contact must belong to the selected company' } });
    }

    const assignment = await resolveLeadOwner(req.user, parsed.data.ownerId);
    if (assignment.error) return assignmentError(res, assignment.error);

    const lead = await Lead.create({
      ...parsed.data,
      ownerId: assignment.owner._id,
      statusHistory: [{ status: 'New', changedBy: req.user._id }]
    });
    if (assignment.owner._id.toString() !== req.user._id.toString()) {
      await createNotification({
        userId: assignment.owner._id,
        type: 'lead_assigned',
        title: 'New lead assigned',
        message: 'A new lead has been assigned to you.',
        resourceType: 'Lead',
        resourceId: lead._id
      });
    }
    return res.status(201).json({ data: lead });
  } catch (error) {
    return next(error);
  }
}

export async function updateLead(req, res, next) {
  try {
    const parsed = updateLeadSchema.safeParse(req.body);
    if (!parsed.success || Object.keys(parsed.data || {}).length === 0) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide valid lead fields', details: parsed.error?.issues || [] } });
    }
    const owners = await ownerIdsFor(req.user);
    const lead = await Lead.findOne({ _id: req.params.id, ...(owners ? { ownerId: { $in: owners } } : {}) });
    if (!lead) return res.status(404).json({ error: { code: 'LEAD_NOT_FOUND', message: 'Lead not found' } });

    const { ownerId: requestedOwnerId, ...updates } = parsed.data;
    let newOwner = null;
    const previousOwnerId = lead.ownerId.toString();
    if (requestedOwnerId) {
      const assignment = await resolveLeadOwner(req.user, requestedOwnerId);
      if (assignment.error) return assignmentError(res, assignment.error);
      newOwner = assignment.owner;
      updates.ownerId = newOwner._id;
    }

    if (updates.contactId) {
      const contact = await Contact.findOne({ _id: updates.contactId, companyId: lead.companyId });
      if (!contact) return res.status(400).json({ error: { code: 'INVALID_CONTACT', message: 'Contact must belong to the lead company' } });
    }

    Object.assign(lead, updates);
    await lead.save();

    if (newOwner && newOwner._id.toString() !== previousOwnerId && newOwner._id.toString() !== req.user._id.toString()) {
      await createNotification({
        userId: newOwner._id,
        type: 'lead_assigned',
        title: 'Lead assigned to you',
        message: 'A lead has been assigned to you.',
        resourceType: 'Lead',
        resourceId: lead._id
      });
    }
    return res.json({ data: lead });
  } catch (error) {
    return next(error);
  }
}

export async function updateLeadStatus(req, res, next) {
  try {
    const parsed = updateLeadStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Lead status is invalid', details: parsed.error.issues } });
    const owners = await ownerIdsFor(req.user);
    const lead = await Lead.findOne({ _id: req.params.id, ...(owners ? { ownerId: { $in: owners } } : {}) });
    if (!lead) return res.status(404).json({ error: { code: 'LEAD_NOT_FOUND', message: 'Lead not found' } });

    if (!canTransitionLead(lead.status, parsed.data.status)) {
      return res.status(409).json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `Cannot move a lead from ${lead.status} to ${parsed.data.status}` } });
    }
    if (parsed.data.status === 'Lost' && !parsed.data.lostReason?.trim()) {
      return res.status(400).json({ error: { code: 'LOST_REASON_REQUIRED', message: 'Provide a reason when marking a lead as Lost' } });
    }

    lead.status = parsed.data.status;
    if (parsed.data.status === 'Lost') lead.lostReason = parsed.data.lostReason.trim();
    if (parsed.data.status === 'Converted') lead.convertedAt = new Date();
    lead.statusHistory.push({ status: parsed.data.status, changedBy: req.user._id });
    await lead.save();

    if (lead.ownerId.toString() !== req.user._id.toString()) {
      await createNotification({
        userId: lead.ownerId,
        type: 'lead_updated',
        title: 'Lead stage updated',
        message: `A lead was moved to ${parsed.data.status}.`,
        resourceType: 'Lead',
        resourceId: lead._id
      });
    }
    return res.json({ data: lead });
  } catch (error) {
    return next(error);
  }
}
