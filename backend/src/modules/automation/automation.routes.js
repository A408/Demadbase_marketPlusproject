import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { getAutomationOverview, runAutomations } from './automation.controller.js';

const router = Router();
router.use(authenticate, authorize('Admin', 'Sales Manager', 'Sales Representative', 'Marketing Manager'));
router.get('/overview', getAutomationOverview);
router.post('/run', authorize('Admin'), runAutomations);
export default router;
