import { Router } from 'express';
import {
  getAnalyticsReports,
  getDashboardSummary,
} from '../controllers/reportController.ts';
import { authenticate, authorize } from '../middleware/auth.ts';

const router = Router();

router.use(authenticate);

router.get('/dashboard', getDashboardSummary);
router.get('/analytics', authorize('admin', 'manager'), getAnalyticsReports);

export default router;
