import { Campaign } from './campaign.model.js';
import { CampaignAccount } from './campaign-account.model.js';
import { Company } from '../companies/company.model.js';
import { campaignSchema,updateCampaignSchema,addAccountsSchema,updateCampaignAccountSchema } from './campaign.validation.js';

export async function listCampaigns(req,res,next){
 try{const data=await Campaign.find().sort({updatedAt:-1}).populate('createdBy','name email');return res.json({data});}
 catch(error){return next(error);}
}
export async function createCampaign(req,res,next){
 try{const parsed=campaignSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Campaign details are invalid',details:parsed.error.issues}});
 if(parsed.data.startAt&&parsed.data.endAt&&new Date(parsed.data.endAt)<new Date(parsed.data.startAt))return res.status(400).json({error:{code:'INVALID_DATE_RANGE',message:'Campaign end date must be after start date'}});
 const campaign=await Campaign.create({...parsed.data,createdBy:req.user._id});return res.status(201).json({data:campaign});}
 catch(error){return next(error);}
}
export async function updateCampaign(req,res,next){
 try{const parsed=updateCampaignSchema.safeParse(req.body);if(!parsed.success||!Object.keys(parsed.data||{}).length)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Provide valid campaign fields',details:parsed.error?.issues||[]}});
 const campaign=await Campaign.findById(req.params.id);if(!campaign)return res.status(404).json({error:{code:'CAMPAIGN_NOT_FOUND',message:'Campaign not found'}});
 if(parsed.data.startAt&&parsed.data.endAt&&new Date(parsed.data.endAt)<new Date(parsed.data.startAt))return res.status(400).json({error:{code:'INVALID_DATE_RANGE',message:'Campaign end date must be after start date'}});
 Object.assign(campaign,parsed.data);await campaign.save();return res.json({data:campaign});}
 catch(error){return next(error);}
}
export async function deleteCampaign(req,res,next){
 try{const campaign=await Campaign.findById(req.params.id);if(!campaign)return res.status(404).json({error:{code:'CAMPAIGN_NOT_FOUND',message:'Campaign not found'}});
 if(campaign.status!=='Draft'&&req.user.role!=='Admin')return res.status(409).json({error:{code:'CAMPAIGN_ALREADY_STARTED',message:'Only draft campaigns can be deleted'}});
 await CampaignAccount.deleteMany({campaignId:campaign._id});await campaign.deleteOne();return res.status(204).send();}
 catch(error){return next(error);}
}
export async function addCampaignAccounts(req,res,next){
 try{const parsed=addAccountsSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Company IDs are invalid',details:parsed.error.issues}});
 const campaign=await Campaign.findById(req.params.id);if(!campaign)return res.status(404).json({error:{code:'CAMPAIGN_NOT_FOUND',message:'Campaign not found'}});
 const uniqueIds=[...new Set(parsed.data.companyIds)];
 const companies=await Company.find({_id:{$in:uniqueIds}}).select('_id industry lifecycle intentBand');
 if(companies.length!==uniqueIds.length)return res.status(400).json({error:{code:'INVALID_COMPANY',message:'One or more company IDs do not exist'}});
 const inserted=await CampaignAccount.insertMany(uniqueIds.map(companyId=>({campaignId:campaign._id,companyId,addedBy:req.user._id})),{ordered:false}).catch(error=>{if(error.code===11000)return error.insertedDocs||[];throw error;});
 return res.status(201).json({data:{added:inserted.length,requested:uniqueIds.length}});
 }catch(error){return next(error);}
}
export async function listCampaignAccounts(req,res,next){
 try{const campaign=await Campaign.findById(req.params.id);if(!campaign)return res.status(404).json({error:{code:'CAMPAIGN_NOT_FOUND',message:'Campaign not found'}});
 const data=await CampaignAccount.find({campaignId:campaign._id}).sort({createdAt:-1}).populate('companyId','name domain industry intentScore intentBand lifecycle');
 return res.json({data});}
 catch(error){return next(error);}
}
export async function updateCampaignAccount(req,res,next){
 try{const parsed=updateCampaignAccountSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Campaign account update is invalid',details:parsed.error.issues}});
 const item=await CampaignAccount.findOneAndUpdate({campaignId:req.params.id,companyId:req.params.companyId},{$set:parsed.data,...(parsed.data.status==='Responded'||parsed.data.status==='Engaged'?{$set:{...parsed.data,lastActivityAt:new Date()}}:{})},{new:true,runValidators:true});
 if(!item)return res.status(404).json({error:{code:'CAMPAIGN_ACCOUNT_NOT_FOUND',message:'Campaign account not found'}});
 return res.json({data:item});}
 catch(error){return next(error);}
}
export async function campaignSummary(req,res,next){
 try{const campaign=await Campaign.findById(req.params.id);if(!campaign)return res.status(404).json({error:{code:'CAMPAIGN_NOT_FOUND',message:'Campaign not found'}});
 const counts=await CampaignAccount.aggregate([{$match:{campaignId:campaign._id}},{$group:{_id:'$status',count:{$sum:1}}}]);
 const byStatus=Object.fromEntries(counts.map(item=>[item._id,item.count]));
 return res.json({data:{campaignId:campaign._id,totalAccounts:counts.reduce((sum,item)=>sum+item.count,0),byStatus,budget:campaign.budget,status:campaign.status}});
 }catch(error){return next(error);}
}
