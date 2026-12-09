import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { listUsers,updateUser } from './user.controller.js';
const router=Router();
router.use(authenticate,authorize('Admin'));
router.get('/',listUsers);
router.patch('/:id',updateUser);
export default router;
