import { Router } from 'express';
import {
  adjustStock,
  getInventoryOverview,
  listStockTransactions,
} from '../controllers/inventoryController.ts';
import { authenticate, authorize } from '../middleware/auth.ts';

const router = Router();

router.use(authenticate, authorize('admin', 'manager'));

router.get('/overview', getInventoryOverview);
router.get('/transactions', listStockTransactions);
router.post('/adjust', adjustStock);

export default router;
