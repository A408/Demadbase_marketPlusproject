import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { askCopilot, getCopilotStatus, getAccountIntelligence } from './ai.controller.js';

const router = Router();
const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  keyGenerator: (req) => req.user._id.toString(),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'AI_RATE_LIMIT', message: 'Too many AI requests. Try again later.' } }
});

router.use(authenticate, authorize('Admin', 'Sales Manager', 'Sales Representative', 'Marketing Manager'));
router.get('/status', getCopilotStatus);
router.get('/accounts/:companyId/intelligence', aiLimiter, getAccountIntelligence);
router.post('/ask', aiLimiter, askCopilot);

export default router;
