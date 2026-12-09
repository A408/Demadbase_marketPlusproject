import { Company } from './company.model.js';
import { User } from '../users/user.model.js';
import { createCompanySchema, updateCompanySchema } from './company.validation.js';

async function ownerScope(user) {
  if (['Admin','Marketing Manager'].includes(user.role)) return null;
  if (user.role === 'Sales Manager') {
    const reports = await User.find({ managerId: user._id, active: true }).distinct('_id');
    return [user._id, ...reports];
  }
  return [user._id];
}

export async function listCompanies(req, res, next) {
  try {
    const owners = await ownerScope(req.user);
    const filter = owners ? { ownerId: { $in: owners } } : {};
    if (req.query.industry) filter.industry = String(req.query.industry).slice(0,100);
    if (req.query.lifecycle) filter.lifecycle = req.query.lifecycle;
    if (req.query.q) filter.$text = { $search: String(req.query.q).slice(0,100) };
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
    return res.json({ data: company });
  } catch (error) { return next(error); }
}

export async function createCompany(req, res, next) {
  try {
    const parsed = createCompanySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error:{code:'VALIDATION_ERROR',message:'Company details are invalid',details:parsed.error.issues} });
    const company = await Company.create({ ...parsed.data, ownerId: req.user._id });
    return res.status(201).json({ data: company });
  } catch (error) { return next(error); }
}

export async function updateCompany(req, res, next) {
  try {
    const parsed = updateCompanySchema.safeParse(req.body);
    if (!parsed.success || Object.keys(parsed.data || {}).length === 0) return res.status(400).json({ error:{code:'VALIDATION_ERROR',message:'Provide valid company fields',details:parsed.error?.issues || []} });
    const owners = await ownerScope(req.user);
    const company = await Company.findOneAndUpdate(
      { _id:req.params.id, ...(owners ? { ownerId:{ $in:owners } } : {}) },
      { $set:parsed.data }, { new:true, runValidators:true }
    );
    if (!company) return res.status(404).json({ error:{code:'COMPANY_NOT_FOUND',message:'Company not found'} });
    return res.json({ data:company });
  } catch (error) { return next(error); }
}

export async function deleteCompany(req, res, next) {
  try {
    const company = await Company.findByIdAndDelete(req.params.id);
    if (!company) return res.status(404).json({ error:{code:'COMPANY_NOT_FOUND',message:'Company not found'} });
    return res.status(204).send();
  } catch (error) { return next(error); }
}
