import { Contact } from './contact.model.js';
import { Company } from '../companies/company.model.js';
import { User } from '../users/user.model.js';
import { contactSchema, updateContactSchema } from './contact.validation.js';

async function visibleCompanies(user) {
  if (['Admin','Marketing Manager'].includes(user.role)) return null;
  const owners = user.role === 'Sales Manager'
    ? [user._id, ...await User.find({ managerId:user._id, active:true }).distinct('_id')]
    : [user._id];
  return Company.find({ ownerId:{ $in:owners } }).distinct('_id');
}

export async function listContacts(req,res,next) {
  try {
    const ids = await visibleCompanies(req.user);
    const filter = ids ? { companyId:{ $in:ids } } : {};
    if (req.query.companyId) {
      if (ids && !ids.some((id) => id.toString() === String(req.query.companyId))) {
        return res.status(404).json({error:{code:'COMPANY_NOT_FOUND',message:'Company not found'}});
      }
      filter.companyId = req.query.companyId;
    }
    const page=Math.max(1,Number.parseInt(req.query.page,10)||1), limit=Math.min(100,Math.max(1,Number.parseInt(req.query.limit,10)||20));
    const [data,total]=await Promise.all([Contact.find(filter).sort({updatedAt:-1}).skip((page-1)*limit).limit(limit).populate('companyId','name domain'),Contact.countDocuments(filter)]);
    return res.json({data,meta:{page,limit,total,pages:Math.ceil(total/limit)}});
  } catch(error){return next(error);}
}
export async function createContact(req,res,next) {
  try {
    const parsed=contactSchema.safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Contact details are invalid',details:parsed.error.issues}});
    const ids=await visibleCompanies(req.user);
    if(ids && !ids.some((id) => id.toString() === parsed.data.companyId))return res.status(404).json({error:{code:'COMPANY_NOT_FOUND',message:'Company not found'}});
    const company=await Company.findById(parsed.data.companyId);
    if(!company)return res.status(404).json({error:{code:'COMPANY_NOT_FOUND',message:'Company not found'}});
    const contact=await Contact.create(parsed.data);
    return res.status(201).json({data:contact});
  } catch(error){return next(error);}
}
export async function updateContact(req,res,next) {
  try {
    const parsed=updateContactSchema.safeParse(req.body);
    if(!parsed.success||Object.keys(parsed.data||{}).length===0)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Provide valid contact fields',details:parsed.error?.issues||[]}});
    const ids=await visibleCompanies(req.user);
    const filter={_id:req.params.id,...(ids?{companyId:{$in:ids}}:{})};
    const contact=await Contact.findOneAndUpdate(filter,{$set:parsed.data},{new:true,runValidators:true});
    if(!contact)return res.status(404).json({error:{code:'CONTACT_NOT_FOUND',message:'Contact not found'}});
    return res.json({data:contact});
  } catch(error){return next(error);}
}
export async function deleteContact(req,res,next) {
  try {
    const ids=await visibleCompanies(req.user);
    const contact=await Contact.findOneAndDelete({_id:req.params.id,...(ids?{companyId:{$in:ids}}:{})});
    if(!contact)return res.status(404).json({error:{code:'CONTACT_NOT_FOUND',message:'Contact not found'}});
    return res.status(204).send();
  } catch(error){return next(error);}
}
