import { Lead } from './lead.model.js';
import { Company } from '../companies/company.model.js';
import { Contact } from '../contacts/contact.model.js';
import { User } from '../users/user.model.js';
import { createLeadSchema, updateLeadSchema, updateLeadStatusSchema } from './lead.validation.js';
import { canTransitionLead } from './lead.service.js';

async function ownerIdsFor(user) {
  if (user.role === 'Admin') return null;
  if (user.role === 'Sales Manager') return [user._id, ...await User.find({managerId:user._id,active:true}).distinct('_id')];
  return [user._id];
}

async function canSeeCompany(user, companyId) {
  if (user.role === 'Admin') return Boolean(await Company.exists({_id:companyId}));
  if (user.role === 'Marketing Manager') return false;
  const owners=await ownerIdsFor(user);
  return Boolean(await Company.exists({_id:companyId,ownerId:{$in:owners}}));
}

export async function listLeads(req,res,next) {
  try {
    const owners=await ownerIdsFor(req.user);
    const filter=owners?{ownerId:{$in:owners}}:{};
    if(req.query.status)filter.status=req.query.status;
    const page=Math.max(1,Number.parseInt(req.query.page,10)||1),limit=Math.min(100,Math.max(1,Number.parseInt(req.query.limit,10)||20));
    const [data,total]=await Promise.all([Lead.find(filter).sort({updatedAt:-1}).skip((page-1)*limit).limit(limit).populate('companyId','name domain').populate('contactId','firstName lastName email').populate('ownerId','name email'),Lead.countDocuments(filter)]);
    return res.json({data,meta:{page,limit,total,pages:Math.ceil(total/limit)}});
  }catch(error){return next(error);}
}

export async function createLead(req,res,next) {
  try {
    const parsed=createLeadSchema.safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Lead details are invalid',details:parsed.error.issues}});
    if(!await canSeeCompany(req.user,parsed.data.companyId))return res.status(404).json({error:{code:'COMPANY_NOT_FOUND',message:'Company not found'}});
    if(parsed.data.contactId){
      const contact=await Contact.findOne({_id:parsed.data.contactId,companyId:parsed.data.companyId});
      if(!contact)return res.status(400).json({error:{code:'INVALID_CONTACT',message:'Contact must belong to the selected company'}});
    }
    const lead=await Lead.create({...parsed.data,ownerId:req.user._id,statusHistory:[{status:'New',changedBy:req.user._id}]});
    return res.status(201).json({data:lead});
  }catch(error){return next(error);}
}

export async function updateLead(req,res,next) {
  try {
    const parsed=updateLeadSchema.safeParse(req.body);
    if(!parsed.success||Object.keys(parsed.data||{}).length===0)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Provide valid lead fields',details:parsed.error?.issues||[]}});
    const owners=await ownerIdsFor(req.user);
    const lead=await Lead.findOne({_id:req.params.id,...(owners?{ownerId:{$in:owners}}:{})});
    if(!lead)return res.status(404).json({error:{code:'LEAD_NOT_FOUND',message:'Lead not found'}});
    if(parsed.data.contactId){
      const contact=await Contact.findOne({_id:parsed.data.contactId,companyId:lead.companyId});
      if(!contact)return res.status(400).json({error:{code:'INVALID_CONTACT',message:'Contact must belong to the lead company'}});
    }
    Object.assign(lead,parsed.data);
    await lead.save();
    return res.json({data:lead});
  }catch(error){return next(error);}
}

export async function updateLeadStatus(req,res,next) {
  try {
    const parsed=updateLeadStatusSchema.safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Lead status is invalid',details:parsed.error.issues}});
    const owners=await ownerIdsFor(req.user);
    const lead=await Lead.findOne({_id:req.params.id,...(owners?{ownerId:{$in:owners}}:{})});
    if(!lead)return res.status(404).json({error:{code:'LEAD_NOT_FOUND',message:'Lead not found'}});
    if(!canTransitionLead(lead.status,parsed.data.status))return res.status(409).json({error:{code:'INVALID_STATUS_TRANSITION',message:`Cannot move a lead from ${lead.status} to ${parsed.data.status}`}});
    if(parsed.data.status==='Lost'&&!parsed.data.lostReason?.trim())return res.status(400).json({error:{code:'LOST_REASON_REQUIRED',message:'Provide a reason when marking a lead as Lost'}});
    lead.status=parsed.data.status;
    if(parsed.data.status==='Lost')lead.lostReason=parsed.data.lostReason.trim();
    if(parsed.data.status==='Converted')lead.convertedAt=new Date();
    lead.statusHistory.push({status:parsed.data.status,changedBy:req.user._id});
    await lead.save();
    return res.json({data:lead});
  }catch(error){return next(error);}
}
