import { Router } from 'express';
import {
  createPurchase,
  listPurchases,
} from '../controllers/purchaseController.ts';
import { authenticate, authorize } from '../middleware/auth.ts';

const router = Router();

router.use(authenticate, authorize('admin', 'manager'));

router.get('/', listPurchases);
router.post('/', createPurchase);

export default router;
