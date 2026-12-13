import { Router } from 'express';
import {
  cancelBookingHandler,
  downloadBookingTicketHandler,
  getBookingByIdHandler,
  getMyBookingsHandler,
} from '../controllers/bookingController';
import { authenticate } from '../middleware/authMiddleware';

const router = Router();

router.get('/me', authenticate, getMyBookingsHandler);
router.get('/:id/ticket', authenticate, downloadBookingTicketHandler);
router.get('/:id', authenticate, getBookingByIdHandler);
router.post('/:id/cancel', authenticate, cancelBookingHandler);

export default router;
