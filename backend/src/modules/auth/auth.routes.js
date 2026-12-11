import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { changePassword, createUser, getCurrentUser, login, logout, requestAccess } from './auth.controller.js';

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'LOGIN_RATE_LIMIT', message: 'Too many login attempts. Try again later.' } }
});

router.post('/login', loginLimiter, login);
const requestAccessLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'ACCESS_REQUEST_RATE_LIMIT', message: 'Too many access requests. Try again later.' } }
});
router.post('/request-access', requestAccessLimiter, requestAccess);
router.post('/logout', authenticate, logout);
router.patch('/password', authenticate, changePassword);
router.get('/me', authenticate, getCurrentUser);
router.post('/register', authenticate, authorize('Admin'), createUser);

export default router;
