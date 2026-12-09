import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authenticate } from '../../middleware/authenticate.js';
import { postCopilotMessage } from './copilot.controller.js';
const router = Router();
router.use(authenticate);
router.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler(_req, res) {
    return res.status(429).json({ error: { code: 'COPILOT_RATE_LIMITED', message: 'You have sent several messages. Please wait a minute and try again.' } });
  }
}));
router.post('/chat', postCopilotMessage);
export default router;
