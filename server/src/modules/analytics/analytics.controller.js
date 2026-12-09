import { Company } from '../companies/company.model.js';
import { Lead } from '../leads/lead.model.js';
import { Campaign } from '../campaigns/campaign.model.js';
import { CampaignAccount } from '../campaigns/campaign-account.model.js';
import { Task } from '../tasks/task.model.js';
import { Activity } from '../activities/activity.model.js';
import { User } from '../users/user.model.js';

async function ownerIds(user){
 if(user.role==='Admin'||user.role==='Marketing Manager')return null;
 if(user.role==='Sales Manager')return [user._id,...await User.find({managerId:user._id,active:true}).distinct('_id')];
 return [user._id];
}
async function scopes(user){
 const owners=await ownerIds(user);
 const companyFilter=owners?{ownerId:{$in:owners}}:{};
 const leadFilter=user.role==='Marketing Manager'?{_id:{$exists:false}}:owners?{ownerId:{$in:owners}}:{};
 const taskFilter=owners?{$or:[{assignedTo:{$in:owners}},{createdBy:{$in:owners}}]}:{};
 const companyIds=await Company.find(companyFilter).distinct('_id');
 return {companyFilter,leadFilter,taskFilter,companyIds};
}

export async function overview(req,res,next){
 try{
  const {companyFilter,leadFilter,taskFilter,companyIds}=await scopes(req.user);
  const now=new Date(),since=new Date(now.getTime()-30*24*60*60*1000);
  const [
   totalAccounts,highIntentAccounts,activeLeads,pipelineRows,activeCampaigns,pendingTasks,overdueTasks,recentActivity
  ]=await Promise.all([
   Company.countDocuments(companyFilter),
   Company.countDocuments({...companyFilter,intentBand:'High'}),
   Lead.countDocuments({...leadFilter,status:{$nin:['Converted','Lost']}}),
   Lead.aggregate([{$match:leadFilter},{$match:{status:{$nin:['Converted','Lost']}}},{$group:{_id:null,value:{$sum:'$estimatedValue'}}}]),
   ['Admin','Marketing Manager'].includes(req.user.role)?Campaign.countDocuments({status:'Active'}):Promise.resolve(0),
   Task.countDocuments({...taskFilter,status:{$ne:'Completed'},dueAt:{$gte:now}}),
   Task.countDocuments({...taskFilter,status:{$ne:'Completed'},dueAt:{$lt:now}}),
   companyIds.length?Activity.countDocuments({companyId:{$in:companyIds},occurredAt:{$gte:since}}):0
  ]);
  return res.json({data:{totalAccounts,highIntentAccounts,activeLeads,pipelineValue:pipelineRows[0]?.value||0,activeCampaigns,pendingTasks,overdueTasks,recentActivity,periodDays:30}});
 }catch(error){return next(error);}
}

export async function pipeline(req,res,next){
 try{
  const {leadFilter}=await scopes(req.user);
  const rows=await Lead.aggregate([{$match:leadFilter},{$group:{_id:'$status',count:{$sum:1},estimatedValue:{$sum:'$estimatedValue'}}},{$sort:{_id:1}}]);
  return res.json({data:rows.map(row=>({status:row._id,count:row.count,estimatedValue:row.estimatedValue}))});
 }catch(error){return next(error);}
}

export async function campaignPerformance(req,res,next){
 try{
  const campaigns=await Campaign.find().sort({createdAt:-1}).select('name channel status budget startAt endAt');
  const ids=campaigns.map(item=>item._id);
  const grouped=await CampaignAccount.aggregate([{$match:{campaignId:{$in:ids}}},{$group:{_id:{campaignId:'$campaignId',status:'$status'},count:{$sum:1}}}]);
  const byCampaign=new Map();
  for(const row of grouped){const key=row._id.campaignId.toString();const value=byCampaign.get(key)||{};value[row._id.status]=row.count;byCampaign.set(key,value);}
  const data=campaigns.map(item=>({campaign:item,accounts:byCampaign.get(item._id.toString())||{}}));
  return res.json({data});
 }catch(error){return next(error);}
}
