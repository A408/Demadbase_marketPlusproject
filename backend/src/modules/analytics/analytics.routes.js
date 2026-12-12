import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { getAnalyticsOverview } from './analytics.controller.js';

const router = Router();
router.use(authenticate, authorize('Admin', 'Sales Manager', 'Sales Representative', 'Marketing Manager'));
router.get('/overview', getAnalyticsOverview);
export default router;
