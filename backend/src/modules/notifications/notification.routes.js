import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { listNotifications,markAllNotificationsRead,markNotificationRead } from './notification.controller.js';
const router=Router();
router.use(authenticate);
router.get('/',listNotifications);
router.patch('/read-all',markAllNotificationsRead);
router.patch('/:id/read',markNotificationRead);
export default router;
