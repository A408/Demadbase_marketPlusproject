import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { postCopilotMessage } from './copilot.controller.js';
const router = Router();
router.use(authenticate);
router.post('/chat', postCopilotMessage);
export default router;
