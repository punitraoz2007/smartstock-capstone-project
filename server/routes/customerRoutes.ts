import { Router } from 'express';
import {
  createCustomer,
  deleteCustomer,
  listCustomers,
  updateCustomer,
} from '../controllers/customerController.ts';
import { authenticate, authorize } from '../middleware/auth.ts';

const router = Router();

router.use(authenticate);

router.get('/', authorize('admin', 'manager', 'staff'), listCustomers);
router.post('/', authorize('admin', 'manager', 'staff'), createCustomer);
router.put('/:id', authorize('admin', 'manager'), updateCustomer);
router.delete('/:id', authorize('admin', 'manager'), deleteCustomer);

export default router;
