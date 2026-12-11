import { Company } from './company.model.js';
import { User } from '../users/user.model.js';
import { Contact } from '../contacts/contact.model.js';
import { Lead } from '../leads/lead.model.js';
import { createCompanySchema, updateCompanySchema } from './company.validation.js';

async function ownerScope(user) {
  if (['Admin','Marketing Manager'].includes(user.role)) return null;
  if (user.role === 'Sales Manager') {
    const reports = await User.find({ managerId: user._id, active: true }).distinct('_id');
    return [user._id, ...reports];
  }
  return [user._id];
}

async function resolveOwner(user, requestedOwnerId) {
  const targetId=requestedOwnerId||user._id;
  const target=await User.findOne({_id:targetId,active:true});
  if(!target)return {error:'OWNER_NOT_FOUND'};
  if(!['Admin','Sales Manager','Sales Representative'].includes(target.role))return {error:'INVALID_OWNER_ROLE'};
  const scope=await ownerScope(user);
  if(scope&&!scope.some(id=>id.toString()===target._id.toString()))return {error:'OWNER_OUT_OF_SCOPE'};
  return {ownerId:target._id};
}

export async function listCompanies(req, res, next) {
  try {
    const owners = await ownerScope(req.user);
    const filter = owners ? { ownerId: { $in: owners } } : {};
    if (req.query.industry) filter.industry = String(req.query.industry).trim().slice(0,100);
    if (req.query.lifecycle) {
      if (!['Prospect', 'Customer', 'Partner', 'Inactive'].includes(req.query.lifecycle)) {
        return res.status(400).json({ error: { code: 'INVALID_LIFECYCLE_FILTER', message: 'The requested lifecycle filter is invalid' } });
      }
      filter.lifecycle = req.query.lifecycle;
    }
    if (req.query.q !== undefined) {
      const query = String(req.query.q).trim();
      if (query.length > 100) return res.status(400).json({ error: { code: 'INVALID_SEARCH', message: 'Search text must be 100 characters or fewer' } });
      if (query) filter.$text = { $search: query };
    }
    const page = Math.max(1, Number.parseInt(req.query.page,10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit,10) || 20));
    const [items,total] = await Promise.all([
      Company.find(filter).sort({ updatedAt: -1 }).skip((page-1)*limit).limit(limit).populate('ownerId','name email'),
      Company.countDocuments(filter)
    ]);
    return res.json({ data: items, meta: { page, limit, total, pages: Math.ceil(total/limit) } });
  } catch (error) { return next(error); }
}

export async function getCompany(req, res, next) {
  try {
    const owners = await ownerScope(req.user);
    const filter = { _id: req.params.id, ...(owners ? { ownerId: { $in: owners } } : {}) };
    const company = await Company.findOne(filter).populate('ownerId','name email');
    if (!company) return res.status(404).json({ error: { code:'COMPANY_NOT_FOUND', message:'Company not found' } });

    const [contacts, leads, contactCount, leadCount] = await Promise.all([
      Contact.find({ companyId: company._id })
        .sort({ updatedAt: -1 })
        .limit(50)
        .select('firstName lastName title email phone consent source createdAt updatedAt'),
      req.user.role === 'Marketing Manager'
        ? Promise.resolve([])
        : Lead.find({ companyId: company._id, ...(owners ? { ownerId: { $in: owners } } : {}) })
          .sort({ updatedAt: -1 })
          .limit(50)
          .populate('contactId', 'firstName lastName email')
          .populate('ownerId', 'name email'),
      Contact.countDocuments({ companyId: company._id }),
      req.user.role === 'Marketing Manager' ? Promise.resolve(0) : Lead.countDocuments({ companyId: company._id, ...(owners ? { ownerId: { $in: owners } } : {}) })
    ]);

    return res.json({
      data: {
        company,
        contacts,
        leads,
        summary: { contacts: contactCount, leads: leadCount }
      }
    });
  } catch (error) { return next(error); }
}

export async function createCompany(req, res, next) {
  try {
    const parsed = createCompanySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error:{code:'VALIDATION_ERROR',message:'Company details are invalid',details:parsed.error.issues} });
    const owner=await resolveOwner(req.user,parsed.data.ownerId);
    if(owner.error)return res.status(owner.error==='OWNER_OUT_OF_SCOPE'?403:400).json({error:{code:owner.error,message:'The selected account owner is not available to you'}});
    const {ownerId:ignored,...data}=parsed.data;
    const company = await Company.create({ ...data, ownerId: owner.ownerId });
    return res.status(201).json({ data: company });
  } catch (error) { return next(error); }
}

export async function updateCompany(req, res, next) {
  try {
    const parsed = updateCompanySchema.safeParse(req.body);
    if (!parsed.success || Object.keys(parsed.data || {}).length === 0) return res.status(400).json({ error:{code:'VALIDATION_ERROR',message:'Provide valid company fields',details:parsed.error?.issues || []} });
    const owners = await ownerScope(req.user);
    const filter={_id:req.params.id,...(owners?{ownerId:{$in:owners}}:{})};
    const company=await Company.findOne(filter);
    if(!company)return res.status(404).json({error:{code:'COMPANY_NOT_FOUND',message:'Company not found'}});
    const updates={...parsed.data};
    if(updates.ownerId){
      const owner=await resolveOwner(req.user,updates.ownerId);
      if(owner.error)return res.status(owner.error==='OWNER_OUT_OF_SCOPE'?403:400).json({error:{code:owner.error,message:'The selected account owner is not available to you'}});
      updates.ownerId=owner.ownerId;
    }
    Object.assign(company,updates);
    await company.save();
    return res.json({data:company});
  } catch (error) { return next(error); }
}

export async function deleteCompany(req, res, next) {
  try {
    const company=await Company.findById(req.params.id);
    if(!company)return res.status(404).json({error:{code:'COMPANY_NOT_FOUND',message:'Company not found'}});
    const [hasContacts,hasLeads]=await Promise.all([Contact.exists({companyId:company._id}),Lead.exists({companyId:company._id})]);
    if(hasContacts||hasLeads)return res.status(409).json({error:{code:'COMPANY_HAS_DEPENDENCIES',message:'This company has contacts or leads. Mark it Inactive instead of deleting it.'}});
    await company.deleteOne();
    return res.status(204).send();
  } catch (error) { return next(error); }
}
