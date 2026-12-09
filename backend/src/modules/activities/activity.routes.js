import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../../middleware/authenticate.js';
import { listCompanyActivities, receiveTrackingEvent } from './activity.controller.js';

const router=Router();
const trackingLimiter=rateLimit({
  windowMs:15*60*1000,
  limit:120,
  standardHeaders:'draft-7',
  legacyHeaders:false,
  message:{error:{code:'TRACKING_RATE_LIMIT',message:'Too many tracking events. Try again later.'}}
});
router.post('/events',trackingLimiter,receiveTrackingEvent);
router.get('/companies/:companyId',authenticate,listCompanyActivities);
export default router;
