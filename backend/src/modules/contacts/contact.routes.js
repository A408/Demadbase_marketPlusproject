import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import {
  createContact, createContactTrackingToken, deleteContact, getContact,
  listContacts, revokeContactTrackingToken, updateContact
} from './contact.controller.js';

const router = Router();
router.use(authenticate);
router.get('/', listContacts);
router.get('/:id', getContact);
router.post('/', authorize('Admin', 'Sales Manager', 'Sales Representative'), createContact);
router.post('/:id/tracking-token', authorize('Admin', 'Sales Manager', 'Sales Representative'), createContactTrackingToken);
router.delete('/:id/tracking-token', authorize('Admin', 'Sales Manager', 'Sales Representative'), revokeContactTrackingToken);
router.patch('/:id', authorize('Admin', 'Sales Manager', 'Sales Representative'), updateContact);
router.delete('/:id', authorize('Admin', 'Sales Manager', 'Sales Representative'), deleteContact);
export default router;
