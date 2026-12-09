import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { getCompanyIntent } from './intent.controller.js';

const router = Router();
router.use(authenticate);
router.get('/companies/:companyId', getCompanyIntent);
export default router;
