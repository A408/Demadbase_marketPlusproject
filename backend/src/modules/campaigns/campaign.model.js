import mongoose from 'mongoose';

const campaignSchema=new mongoose.Schema({
  name:{type:String,required:true,trim:true,maxlength:160},
  description:{type:String,trim:true,maxlength:2000,default:''},
  channel:{type:String,enum:['Email','LinkedIn','Webinar','Event','Other'],default:'Other'},
  status:{type:String,enum:['Draft','Planned','Active','Paused','Completed'],default:'Draft',index:true},
  startAt:{type:Date,default:null},
  endAt:{type:Date,default:null},
  budget:{type:Number,min:0,default:0},
  audienceRules:{
    industry:{type:String,default:null},
    intentBand:{type:String,enum:['Low','Medium','High'],default:null},
    lifecycle:{type:String,enum:['Prospect','Customer','Partner','Inactive'],default:null}
  },
  createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true}
},{timestamps:true,versionKey:false});

export const Campaign=mongoose.model('Campaign',campaignSchema);
