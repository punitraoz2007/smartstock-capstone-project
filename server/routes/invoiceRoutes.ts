import { Router } from 'express';
import { getInvoice, listInvoices } from '../controllers/invoiceController.ts';
import { authenticate } from '../middleware/auth.ts';

const router = Router();

router.use(authenticate);

router.get('/', listInvoices);
router.get('/:id', getInvoice);

export default router;
