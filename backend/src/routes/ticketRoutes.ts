import { Router } from 'express';
import { verifyTicketHandler } from '../controllers/ticketController';
import { optionalAuthenticate } from '../middleware/authMiddleware';

const router = Router();

router.get('/verify/:ticketId', optionalAuthenticate, verifyTicketHandler);

export default router;
