import mongoose from 'mongoose';

const taskSchema=new mongoose.Schema({
  title:{type:String,required:true,trim:true,maxlength:160},
  description:{type:String,trim:true,maxlength:3000,default:''},
  assignedTo:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  companyId:{type:mongoose.Schema.Types.ObjectId,ref:'Company',default:null,index:true},
  leadId:{type:mongoose.Schema.Types.ObjectId,ref:'Lead',default:null},
  dueAt:{type:Date,required:true,index:true},
  status:{type:String,enum:['Pending','In Progress','Completed'],default:'Pending',index:true},
  completedAt:{type:Date,default:null},
  reminderSentAt:{type:Date,default:null},
  overdueNotifiedAt:{type:Date,default:null},
  automationKey:{type:String,default:undefined}
},{timestamps:true,versionKey:false});
taskSchema.index({assignedTo:1,status:1,dueAt:1});
taskSchema.index({automationKey:1},{unique:true,sparse:true});
export const Task=mongoose.model('Task',taskSchema);
