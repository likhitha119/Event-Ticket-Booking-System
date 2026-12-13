import { Router } from 'express';
import { checkInTicketHandler, verifyTicketHandler } from '../controllers/ticketController';
import { authenticate, optionalAuthenticate, requireAdmin } from '../middleware/authMiddleware';

const router = Router();

router.get('/verify/:ticketId', optionalAuthenticate, verifyTicketHandler);
router.post('/verify/:ticketId/check-in', authenticate, requireAdmin, checkInTicketHandler);

export default router;
