import { Router } from 'express';
import {
  changePassword,
  getAuthStatus,
  getProfile,
  login,
  registerCustomer,
  setupWorkspace,
  updateProfile,
} from '../controllers/authController.ts';
import { authenticate } from '../middleware/auth.ts';

const router = Router();

router.get('/status', getAuthStatus);
router.post('/setup', setupWorkspace);
router.post('/register', registerCustomer);
router.post('/login', login);

router.get('/profile', authenticate, getProfile);
router.put('/profile', authenticate, updateProfile);
router.put('/password', authenticate, changePassword);

export default router;
