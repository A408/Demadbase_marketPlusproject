import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import {
  changePassword, createUser, forgotPassword, getCurrentUser, login, logout,
  requestAccess, resetPassword
} from './auth.controller.js';

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: { code: 'LOGIN_RATE_LIMIT', message: 'Too many login attempts. Try again later.' } }
});
const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: { code: 'REGISTRATION_RATE_LIMIT', message: 'Too many registration attempts. Try again later.' } }
});
const recoveryLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: { code: 'PASSWORD_RECOVERY_RATE_LIMIT', message: 'Too many password recovery attempts. Try again later.' } }
});

router.post('/login', loginLimiter, login);
router.post('/request-access', registrationLimiter, requestAccess);
router.post('/forgot-password', recoveryLimiter, forgotPassword);
router.post('/reset-password', recoveryLimiter, resetPassword);
router.post('/logout', authenticate, logout);
router.patch('/password', authenticate, changePassword);
router.get('/me', authenticate, getCurrentUser);
router.post('/register', authenticate, authorize('Admin'), createUser);

export default router;
