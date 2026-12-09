import { env } from '../../config/env.js';
import { Company } from '../companies/company.model.js';
import { Activity } from './activity.model.js';
import { trackingEventSchema } from './activity.validation.js';
import { INTENT_POINTS } from '../intent/intent.service.js';
import { createNotification } from '../notifications/notification.service.js';

async function ensureRepeatBonus(companyId, visitorId, sessionId, pagePath) {
  const previousVisit=await Activity.exists({companyId,visitorId,sessionId:{$ne:sessionId}});
  if(!previousVisit)return 0;
  const repeatKey=`repeat:${visitorId}:${sessionId}`;
  try {
    await Activity.create({companyId,visitorId,sessionId,eventType:'repeat_visit',pagePath,points:INTENT_POINTS.repeat_visit,idempotencyKey:repeatKey});
    return INTENT_POINTS.repeat_visit;
  } catch(error) {
    if(error.code===11000)return 0;
    throw error;
  }
}

async function syncIntentScore(companyId) {
  const [totals]=await Activity.aggregate([
    {$match:{companyId}},
    {$group:{_id:null,total:{$sum:'$points'}}}
  ]);
  const calculated=Math.min(100,totals?.total||0);
  await Company.updateOne({_id:companyId},[
    {$set:{intentScore:{$max:[{$ifNull:['$intentScore',0]},calculated]}}},
    {$set:{intentBand:{$switch:{branches:[
      {case:{$gte:['$intentScore',70]},then:'High'},
      {case:{$gte:['$intentScore',40]},then:'Medium'}
    ],default:'Low'}}}}
  ]);
  return Company.findById(companyId).select('intentScore intentBand');
}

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

    let duplicate=false;
    let pointsAdded=0;
    const existing=await Activity.findOne({idempotencyKey});
    if(existing){
      if(existing.visitorId!==visitorId||existing.sessionId!==sessionId||existing.eventType!==eventType)
        return res.status(409).json({error:{code:'IDEMPOTENCY_KEY_REUSED',message:'This idempotency key belongs to a different tracking event'}});
      duplicate=true;
    }else{
      try {
        const points=INTENT_POINTS[eventType];
        await Activity.create({companyId:company._id,visitorId,sessionId,eventType,pagePath,points,idempotencyKey});
        pointsAdded=points;
      } catch(error) {
        if(error.code===11000){
          const raced=await Activity.findOne({idempotencyKey});
          if(!raced||raced.visitorId!==visitorId||raced.sessionId!==sessionId||raced.eventType!==eventType)
            return res.status(409).json({error:{code:'IDEMPOTENCY_KEY_REUSED',message:'This idempotency key belongs to a different tracking event'}});
          duplicate=true;
        }else throw error;
      }
    }

    const repeatBonus=await ensureRepeatBonus(company._id,visitorId,sessionId,pagePath);
    pointsAdded+=repeatBonus;
    const updated=await syncIntentScore(company._id);
    if(company.intentBand!=='High'&&updated.intentBand==='High')await createNotification({userId:company.ownerId,type:'high_intent',title:'High-intent account detected',message:`${company.name} reached an intent score of ${updated.intentScore}.`,resourceType:'Company',resourceId:company._id,dedupeKey:`high-intent:${company._id}`});
    return res.status(202).json({data:{accepted:true,duplicate,pointsAdded:duplicate?0:pointsAdded,intentScore:updated.intentScore,intentBand:updated.intentBand}});
  } catch(error){return next(error);}
}
