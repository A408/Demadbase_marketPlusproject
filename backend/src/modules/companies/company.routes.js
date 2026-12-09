import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { createCompany, deleteCompany, getCompany, listCompanies, updateCompany } from './company.controller.js';

const router = Router();
router.use(authenticate);
router.get('/', listCompanies);
router.get('/:id', getCompany);
router.post('/', authorize('Admin','Sales Manager','Sales Representative'), createCompany);
router.patch('/:id', authorize('Admin','Sales Manager','Sales Representative'), updateCompany);
router.delete('/:id', authorize('Admin'), deleteCompany);
export default router;
