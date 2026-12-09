import { User,USER_ROLES } from './user.model.js';
import { updateUserSchema } from './user.validation.js';

export async function listUsers(req,res,next){
 try{
  const page=Math.max(1,Number.parseInt(req.query.page,10)||1),limit=Math.min(100,Math.max(1,Number.parseInt(req.query.limit,10)||50));
  const filter={};
  if(req.query.role&&USER_ROLES.includes(req.query.role))filter.role=req.query.role;
  const [data,total]=await Promise.all([User.find(filter).select('name email role active managerId createdAt').sort({createdAt:-1}).skip((page-1)*limit).limit(limit).populate('managerId','name email'),User.countDocuments(filter)]);
  return res.json({data,meta:{page,limit,total,pages:Math.ceil(total/limit)}});
 }catch(error){return next(error);}
}
export async function updateUser(req,res,next){
 try{
  const parsed=updateUserSchema.safeParse(req.body);
  if(!parsed.success||!Object.keys(parsed.data||{}).length)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'User update is invalid',details:parsed.error?.issues||[]}});
  if(req.params.id===req.user._id.toString()&&parsed.data.active===false)return res.status(400).json({error:{code:'CANNOT_DEACTIVATE_SELF',message:'You cannot deactivate your own account'}});
  const user=await User.findById(req.params.id);
  if(!user)return res.status(404).json({error:{code:'USER_NOT_FOUND',message:'User not found'}});
  if(parsed.data.managerId!==undefined){
   if(parsed.data.managerId===null)user.managerId=null;
   else{
    if((parsed.data.role||user.role)!=='Sales Representative')return res.status(400).json({error:{code:'INVALID_MANAGER',message:'Only Sales Representatives can be assigned to a manager'}});
    const manager=await User.findOne({_id:parsed.data.managerId,role:'Sales Manager',active:true});
    if(!manager||manager._id.toString()===user._id.toString())return res.status(400).json({error:{code:'INVALID_MANAGER',message:'Manager must be a different active Sales Manager'}});
    user.managerId=manager._id;
   }
  }
  if(parsed.data.role&&parsed.data.role!=='Sales Representative')user.managerId=null;
  if(parsed.data.name!==undefined)user.name=parsed.data.name;
  if(parsed.data.role!==undefined)user.role=parsed.data.role;
  if(parsed.data.active!==undefined)user.active=parsed.data.active;
  await user.save();
  const safe=await User.findById(user._id).select('name email role active managerId').populate('managerId','name email');
  return res.json({data:safe});
 }catch(error){return next(error);}
}
