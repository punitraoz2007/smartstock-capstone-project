import { Router } from 'express';
import {
  createSale,
  getSale,
  listSales,
} from '../controllers/saleController.ts';
import { authenticate, authorize } from '../middleware/auth.ts';

const router = Router();

router.use(authenticate);

router.get('/', listSales);
router.get('/:id', getSale);
router.post('/', authorize('admin', 'manager', 'staff'), createSale);

export default router;
