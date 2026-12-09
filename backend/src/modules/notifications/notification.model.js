import mongoose from 'mongoose';

const notificationSchema=new mongoose.Schema({
  userId:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  type:{type:String,enum:['task_assigned','task_reminder','task_overdue','task_completed','high_intent','lead_assigned','lead_updated','campaign_milestone'],required:true},
  title:{type:String,required:true,trim:true,maxlength:160},
  message:{type:String,required:true,trim:true,maxlength:500},
  resourceType:{type:String,enum:['Task','Lead','Company','Campaign'],default:null},
  resourceId:{type:mongoose.Schema.Types.ObjectId,default:null},
  dedupeKey:{type:String,unique:true,sparse:true},
  readAt:{type:Date,default:null,index:true}
},{timestamps:true,versionKey:false});
notificationSchema.index({userId:1,createdAt:-1});
export const Notification=mongoose.model('Notification',notificationSchema);
