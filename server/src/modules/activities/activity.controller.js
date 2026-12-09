import { env } from '../../config/env.js';
import { Company } from '../companies/company.model.js';
import { Activity } from './activity.model.js';
import { trackingEventSchema } from './activity.validation.js';
import { INTENT_POINTS } from '../intent/intent.service.js';

export async function receiveTrackingEvent(req,res,next) {
  try {
    const parsed=trackingEventSchema.safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Tracking event is invalid or consent is missing',details:parsed.error.issues}});
    if(!env.DEMO_COMPANY_ID||!/^[a-f\d]{24}$/i.test(env.DEMO_COMPANY_ID))return res.status(503).json({error:{code:'TRACKING_NOT_CONFIGURED',message:'The demo account has not been configured with a valid account ID'}});
    const company=await Company.findById(env.DEMO_COMPANY_ID);
    if(!company)return res.status(503).json({error:{code:'TRACKING_NOT_CONFIGURED',message:'The configured demo account does not exist'}});
    const {visitorId,sessionId,eventType,pagePath}=parsed.data;
    const idempotencyKey=req.get('x-idempotency-key');
    if(!idempotencyKey||idempotencyKey.length>120)return res.status(400).json({error:{code:'IDEMPOTENCY_KEY_REQUIRED',message:'A unique event idempotency key is required'}});
    if(await Activity.exists({idempotencyKey}))return res.json({data:{accepted:true,duplicate:true,pointsAdded:0}});

    const points=INTENT_POINTS[eventType];
    try {
      await Activity.create({companyId:company._id,visitorId,sessionId,eventType,pagePath,points,idempotencyKey});
    } catch(error) {
      if(error.code===11000)return res.json({data:{accepted:true,duplicate:true,pointsAdded:0}});
      throw error;
    }

    let repeatBonus=0;
    const previousVisit=await Activity.exists({companyId:company._id,visitorId,sessionId:{$ne:sessionId}});
    if(previousVisit){
      const repeatKey=`repeat:${visitorId}:${sessionId}`;
      try {
        await Activity.create({companyId:company._id,visitorId,sessionId,eventType:'repeat_visit',pagePath,points:INTENT_POINTS.repeat_visit,idempotencyKey:repeatKey});
        repeatBonus=INTENT_POINTS.repeat_visit;
      } catch(error) {
        if(error.code!==11000)throw error;
      }
    }

    const totalPoints=points+repeatBonus;
    await Company.updateOne({_id:company._id},[
      {$set:{intentScore:{$min:[100,{$add:[{$ifNull:['$intentScore',0]},totalPoints]}]}}},
      {$set:{intentBand:{$switch:{branches:[
        {case:{$gte:['$intentScore',70]},then:'High'},
        {case:{$gte:['$intentScore',40]},then:'Medium'}
      ],default:'Low'}}}}
    ]);
    const updated=await Company.findById(company._id).select('intentScore intentBand');
    return res.status(202).json({data:{accepted:true,duplicate:false,pointsAdded:totalPoints,repeatBonus,intentScore:updated.intentScore,intentBand:updated.intentBand}});
  } catch(error){return next(error);}
}
