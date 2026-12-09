import { Campaign } from './campaign.model.js';
import { canTransitionCampaign } from './campaign.service.js';
import { CampaignAccount } from './campaign-account.model.js';
import { Company } from '../companies/company.model.js';
import { campaignSchema,updateCampaignSchema,addAccountsSchema,updateCampaignAccountSchema } from './campaign.validation.js';

function validDateRange(startAt,endAt){
  return !startAt||!endAt||new Date(endAt)>=new Date(startAt);
}

export async function listCampaigns(req,res,next){
 try{const data=await Campaign.find().sort({updatedAt:-1}).populate('createdBy','name email');return res.json({data});}
 catch(error){return next(error);}
}
export async function previewCampaignAudience(req, res, next) {
 try {
  const campaign = await Campaign.findById(req.params.id);
  if (!campaign) return res.status(404).json({ error: { code: 'CAMPAIGN_NOT_FOUND', message: 'Campaign not found' } });
  const rules = campaign.audienceRules || {};
  const filter = {};
  if (rules.industry) filter.industry = rules.industry;
  if (rules.lifecycle) filter.lifecycle = rules.lifecycle;
  if (rules.intentBand) filter.intentBand = rules.intentBand;
  const [eligibleCount, sample] = await Promise.all([
   Company.countDocuments(filter),
   Company.find(filter).sort({ intentScore: -1, name: 1 }).limit(100).select('name domain industry lifecycle intentScore intentBand')
  ]);
  return res.json({ data: { campaignId: campaign._id, audienceRules: rules, eligibleCount, sample } });
 } catch(error) { return next(error); }
}
export async function createCampaign(req,res,next){
 try{
  const parsed=campaignSchema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Campaign details are invalid',details:parsed.error.issues}});
  if(!validDateRange(parsed.data.startAt,parsed.data.endAt))return res.status(400).json({error:{code:'INVALID_DATE_RANGE',message:'Campaign end date must be after start date'}});
  const campaign=await Campaign.create({...parsed.data,createdBy:req.user._id});
  return res.status(201).json({data:campaign});
 }catch(error){return next(error);}
}
export async function updateCampaign(req,res,next){
 try{
  const parsed=updateCampaignSchema.safeParse(req.body);
  if(!parsed.success||!Object.keys(parsed.data||{}).length)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Provide valid campaign fields',details:parsed.error?.issues||[]}});
  const campaign=await Campaign.findById(req.params.id);
  if(!campaign)return res.status(404).json({error:{code:'CAMPAIGN_NOT_FOUND',message:'Campaign not found'}});
  if(parsed.data.status&&parsed.data.status!==campaign.status&&!canTransitionCampaign(campaign.status,parsed.data.status))return res.status(409).json({error:{code:'INVALID_CAMPAIGN_TRANSITION',message:'This campaign status transition is not allowed'}});
  const nextStart=parsed.data.startAt===undefined?campaign.startAt:parsed.data.startAt;
  const nextEnd=parsed.data.endAt===undefined?campaign.endAt:parsed.data.endAt;
  if(!validDateRange(nextStart,nextEnd))return res.status(400).json({error:{code:'INVALID_DATE_RANGE',message:'Campaign end date must be after start date'}});
  Object.assign(campaign,parsed.data);await campaign.save();
  return res.json({data:campaign});
 }catch(error){return next(error);}
}
export async function deleteCampaign(req,res,next){
 try{
  const campaign=await Campaign.findById(req.params.id);
  if(!campaign)return res.status(404).json({error:{code:'CAMPAIGN_NOT_FOUND',message:'Campaign not found'}});
  if(campaign.status!=='Draft'&&req.user.role!=='Admin')return res.status(409).json({error:{code:'CAMPAIGN_ALREADY_STARTED',message:'Only draft campaigns can be deleted'}});
  await CampaignAccount.deleteMany({campaignId:campaign._id});await campaign.deleteOne();
  return res.status(204).send();
 }catch(error){return next(error);}
}
export async function addCampaignAccounts(req,res,next){
 try{
  const parsed=addAccountsSchema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Company IDs are invalid',details:parsed.error.issues}});
  const campaign=await Campaign.findById(req.params.id);
  if(!campaign)return res.status(404).json({error:{code:'CAMPAIGN_NOT_FOUND',message:'Campaign not found'}});
  const uniqueIds=[...new Set(parsed.data.companyIds)];
  const companies=await Company.find({_id:{$in:uniqueIds}}).select('_id industry lifecycle intentBand');
  if(companies.length!==uniqueIds.length)return res.status(400).json({error:{code:'INVALID_COMPANY',message:'One or more company IDs do not exist'}});
  const rules=campaign.audienceRules||{};
  const eligible=companies.filter(company=>
    (!rules.industry||company.industry===rules.industry)&&
    (!rules.lifecycle||company.lifecycle===rules.lifecycle)&&
    (!rules.intentBand||company.intentBand===rules.intentBand)
  );
  if(eligible.length!==companies.length)return res.status(400).json({error:{code:'AUDIENCE_RULE_MISMATCH',message:'One or more companies do not match this campaign audience'}});
  const results=await Promise.all(uniqueIds.map(companyId=>CampaignAccount.updateOne(
    {campaignId:campaign._id,companyId},
    {$setOnInsert:{campaignId:campaign._id,companyId,addedBy:req.user._id}},
    {upsert:true}
  )));
  const added=results.filter(result=>result.upsertedCount===1).length;
  return res.status(201).json({data:{added,alreadyIncluded:uniqueIds.length-added,requested:uniqueIds.length}});
 }catch(error){return next(error);}
}
export async function listCampaignAccounts(req,res,next){
 try{
  const campaign=await Campaign.findById(req.params.id);
  if(!campaign)return res.status(404).json({error:{code:'CAMPAIGN_NOT_FOUND',message:'Campaign not found'}});
  const data=await CampaignAccount.find({campaignId:campaign._id}).sort({createdAt:-1}).populate('companyId','name domain industry intentScore intentBand lifecycle');
  return res.json({data});
 }catch(error){return next(error);}
}
export async function updateCampaignAccount(req,res,next){
 try{
  const parsed=updateCampaignAccountSchema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Campaign account update is invalid',details:parsed.error.issues}});
  const update={...parsed.data};
  if(['Responded','Engaged'].includes(parsed.data.status))update.lastActivityAt=new Date();
  if(parsed.data.status==='Converted')update.convertedAt=new Date();
  const item=await CampaignAccount.findOneAndUpdate({campaignId:req.params.id,companyId:req.params.companyId},{$set:update},{new:true,runValidators:true});
  if(!item)return res.status(404).json({error:{code:'CAMPAIGN_ACCOUNT_NOT_FOUND',message:'Campaign account not found'}});
  return res.json({data:item});
 }catch(error){return next(error);}
}
export async function campaignSummary(req, res, next) {
 try {
  const campaign = await Campaign.findById(req.params.id);
  if (!campaign) return res.status(404).json({ error: { code: 'CAMPAIGN_NOT_FOUND', message: 'Campaign not found' } });
  const [summary] = await CampaignAccount.aggregate([
   { $match: { campaignId: campaign._id } },
   { $group: {
    _id: null,
    totalAccounts: { $sum: 1 },
    targeted: { $sum: { $cond: [{ $eq: ['$status', 'Targeted'] }, 1, 0] } },
    engaged: { $sum: { $cond: [{ $eq: ['$status', 'Engaged'] }, 1, 0] } },
    responded: { $sum: { $cond: [{ $eq: ['$status', 'Responded'] }, 1, 0] } },
    converted: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
    suppressed: { $sum: { $cond: [{ $eq: ['$status', 'Suppressed'] }, 1, 0] } },
    attributedRevenue: { $sum: '$attributedRevenue' }
   } }
  ]);
  const totals = summary || { totalAccounts: 0, targeted: 0, engaged: 0, responded: 0, converted: 0, suppressed: 0, attributedRevenue: 0 };
  const responseCount = totals.responded + totals.converted;
  return res.json({ data: {
   campaignId: campaign._id,
   totalAccounts: totals.totalAccounts,
   byStatus: { Targeted: totals.targeted, Engaged: totals.engaged, Responded: totals.responded, Converted: totals.converted, Suppressed: totals.suppressed },
   responseRate: totals.totalAccounts ? Number((responseCount / totals.totalAccounts * 100).toFixed(1)) : 0,
   conversionRate: totals.totalAccounts ? Number((totals.converted / totals.totalAccounts * 100).toFixed(1)) : 0,
   attributedRevenue: totals.attributedRevenue,
   budget: campaign.budget,
   status: campaign.status
  } });
 } catch(error) { return next(error); }
}
