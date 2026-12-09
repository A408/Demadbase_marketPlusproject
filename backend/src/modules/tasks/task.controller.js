import { Task } from './task.model.js';
import { User } from '../users/user.model.js';
import { Company } from '../companies/company.model.js';
import { Lead } from '../leads/lead.model.js';
import { createTaskSchema,updateTaskSchema } from './task.validation.js';
import { canTransitionTask,getTaskDisplayStatus } from './task.service.js';
import { createNotification } from '../notifications/notification.service.js';

async function userScope(user){
 if(user.role==='Admin')return null;
 if(user.role==='Sales Manager')return [user._id,...await User.find({managerId:user._id,active:true}).distinct('_id')];
 return [user._id];
}
async function resolveTaskAssignee(user, requestedId) {
 const targetId = requestedId || user._id.toString();
 const target = await User.findOne({ _id: targetId, active: true });
 if (!target) return { error: 'ASSIGNEE_NOT_FOUND' };
 const scope = await userScope(user);
 if (scope && !scope.some((id) => id.toString() === target._id.toString())) return { error: 'ASSIGNMENT_FORBIDDEN' };
 return { target };
}
export async function getTaskAssignees(req, res, next) {
 try {
  const scope = await userScope(req.user);
  const filter = { active: true, ...(scope ? { _id: { $in: scope } } : {}) };
  const data = await User.find(filter).select('name email role').sort({ name: 1 });
  return res.json({ data });
 } catch(error) { return next(error); }
}
async function canSeeCompany(user,companyId){
 if(user.role==='Admin'||user.role==='Marketing Manager')return Boolean(await Company.exists({_id:companyId}));
 const owners=await userScope(user);
 return Boolean(await Company.exists({_id:companyId,ownerId:{$in:owners}}));
}
function serialize(task){
 const item=task.toObject?task.toObject():task;
 return {...item,displayStatus:getTaskDisplayStatus(item)};
}
export async function listTasks(req,res,next){
 try{
  const scope=await userScope(req.user);
  const filter=scope?{$or:[{assignedTo:{$in:scope}},{createdBy:{$in:scope}}]}:{};
  if(req.query.status)filter.status=req.query.status;
  const page=Math.max(1,Number.parseInt(req.query.page,10)||1),limit=Math.min(100,Math.max(1,Number.parseInt(req.query.limit,10)||30));
  const [items,total]=await Promise.all([Task.find(filter).sort({dueAt:1}).skip((page-1)*limit).limit(limit).populate('assignedTo','name email').populate('createdBy','name email').populate('companyId','name').populate('leadId','status'),Task.countDocuments(filter)]);
  return res.json({data:items.map(serialize),meta:{page,limit,total,pages:Math.ceil(total/limit)}});
 }catch(error){return next(error);}
}
export async function createTask(req,res,next){
 try{
  const parsed=createTaskSchema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Task details are invalid',details:parsed.error.issues}});
  const assignment = await resolveTaskAssignee(req.user, parsed.data.assignedTo);
  if (assignment.error) {
   const forbidden = assignment.error === 'ASSIGNMENT_FORBIDDEN';
   return res.status(forbidden ? 403 : 404).json({ error: { code: assignment.error, message: forbidden ? 'You cannot assign tasks to this user' : 'Assigned user not found' } });
  }
  const target = assignment.target;
  const scope = await userScope(req.user);
  if(parsed.data.companyId&&!await canSeeCompany(req.user,parsed.data.companyId))return res.status(404).json({error:{code:'COMPANY_NOT_FOUND',message:'Company not found'}});
  if(parsed.data.leadId){
   const lead=await Lead.findById(parsed.data.leadId);
   if(!lead|| (scope&&!scope.some(id=>id.toString()===lead.ownerId.toString())))return res.status(404).json({error:{code:'LEAD_NOT_FOUND',message:'Lead not found'}});
  }
  const { assignedTo: ignoredAssignee, ...taskData } = parsed.data;
  const task=await Task.create({...taskData,assignedTo:target._id,createdBy:req.user._id});
  if(target._id.toString()!==req.user._id.toString())await createNotification({userId:target._id,type:'task_assigned',title:'New task assigned',message:`“${task.title}” has been assigned to you.`,resourceType:'Task',resourceId:task._id});
  const populated=await Task.findById(task._id).populate('assignedTo','name email').populate('createdBy','name email').populate('companyId','name').populate('leadId','status');
  return res.status(201).json({data:serialize(populated)});
 }catch(error){return next(error);}
}
export async function updateTask(req,res,next){
 try{
  const parsed=updateTaskSchema.safeParse(req.body);
  if(!parsed.success||!Object.keys(parsed.data||{}).length)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Provide valid task fields',details:parsed.error?.issues||[]}});
  const scope=await userScope(req.user);
  const filter={_id:req.params.id,...(scope?{$or:[{assignedTo:{$in:scope}},{createdBy:{$in:scope}}]}:{})};
  const task=await Task.findOne(filter);
  if(!task)return res.status(404).json({error:{code:'TASK_NOT_FOUND',message:'Task not found'}});
  if(parsed.data.status&&!canTransitionTask(task.status,parsed.data.status))return res.status(409).json({error:{code:'INVALID_TASK_TRANSITION',message:`Cannot move a task from ${task.status} to ${parsed.data.status}`}});
  const previousStatus=task.status;
  const previousAssigneeId=task.assignedTo.toString();
  const { assignedTo: requestedAssigneeId, ...updates } = parsed.data;
  let nextAssignee = null;
  if (requestedAssigneeId) {
   const assignment = await resolveTaskAssignee(req.user, requestedAssigneeId);
   if (assignment.error) {
    const forbidden = assignment.error === 'ASSIGNMENT_FORBIDDEN';
    return res.status(forbidden ? 403 : 404).json({ error: { code: assignment.error, message: forbidden ? 'You cannot assign tasks to this user' : 'Assigned user not found' } });
   }
   nextAssignee = assignment.target;
   updates.assignedTo = nextAssignee._id;
  }
  Object.assign(task,updates);
  if(parsed.data.status==='Completed'&&previousStatus!=='Completed')task.completedAt=new Date();
  if(parsed.data.status&&parsed.data.status!=='Completed')task.completedAt=null;
  await task.save();
  if (nextAssignee && nextAssignee._id.toString() !== previousAssigneeId && nextAssignee._id.toString() !== req.user._id.toString()) {
   await createNotification({userId:nextAssignee._id,type:'task_assigned',title:'Task reassigned to you',message:`“${task.title}” has been assigned to you.`,resourceType:'Task',resourceId:task._id});
  }
  if(task.status==='Completed'&&task.createdBy.toString()!==req.user._id.toString())await createNotification({userId:task.createdBy,type:'task_completed',title:'Task completed',message:`“${task.title}” has been completed.`,resourceType:'Task',resourceId:task._id});
  return res.json({data:serialize(task)});
 }catch(error){return next(error);}
}
export async function deleteTask(req,res,next){
 try{const task=await Task.findByIdAndDelete(req.params.id);if(!task)return res.status(404).json({error:{code:'TASK_NOT_FOUND',message:'Task not found'}});return res.status(204).send();}
 catch(error){return next(error);}
}
