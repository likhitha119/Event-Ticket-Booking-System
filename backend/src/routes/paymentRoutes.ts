import { Router } from 'express';
import {
  createPaymentOrderHandler,
  getPaymentStatusHandler,
  sandboxCallbackHandler,
  verifyPaymentHandler,
} from '../controllers/paymentController';
import { authenticate } from '../middleware/authMiddleware';

const router = Router();

router.post('/create-order', authenticate, createPaymentOrderHandler);
router.post('/sandbox-callback', authenticate, sandboxCallbackHandler);
router.post('/verify', authenticate, verifyPaymentHandler);
router.get('/:id/status', authenticate, getPaymentStatusHandler);

export default router;
