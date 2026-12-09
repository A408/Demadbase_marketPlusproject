import { Notification } from './notification.model.js';

export async function listNotifications(req,res,next){
 try{
  const page=Math.max(1,Number.parseInt(req.query.page,10)||1),limit=Math.min(100,Math.max(1,Number.parseInt(req.query.limit,10)||30));
  const filter={userId:req.user._id};
  const [data,total,unread]=await Promise.all([Notification.find(filter).sort({createdAt:-1}).skip((page-1)*limit).limit(limit),Notification.countDocuments(filter),Notification.countDocuments({...filter,readAt:null})]);
  return res.json({data,meta:{page,limit,total,unread}});
 }catch(error){return next(error);}
}
export async function markNotificationRead(req,res,next){
 try{const item=await Notification.findOneAndUpdate({userId:req.user._id,_id:req.params.id,readAt:null},{$set:{readAt:new Date()}},{new:true});if(!item)return res.status(404).json({error:{code:'NOTIFICATION_NOT_FOUND',message:'Unread notification not found'}});return res.json({data:item});}
 catch(error){return next(error);}
}
export async function markAllNotificationsRead(req,res,next){
 try{const result=await Notification.updateMany({userId:req.user._id,readAt:null},{$set:{readAt:new Date()}});return res.json({data:{updated:result.modifiedCount}});}
 catch(error){return next(error);}
}
