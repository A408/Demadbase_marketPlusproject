import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { createUser, getCurrentUser, login, logout } from './auth.controller.js';

const router = Router();
router.post('/login', login);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getCurrentUser);
router.post('/register', authenticate, authorize('Admin'), createUser);

export default router;
