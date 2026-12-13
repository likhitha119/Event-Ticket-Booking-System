import { Router } from 'express';
import {
  addSeatsHandler,
  adminOverviewHandler,
  createEventHandler,
  deleteEventHandler,
  getEventHandler,
  listEventsHandler,
  searchEventsHandler,
  updateEventHandler,
} from '../controllers/eventController';
import { bookEventHandler } from '../controllers/bookingController';
import { authenticate, requireAdmin } from '../middleware/authMiddleware';

const router = Router();

router.get('/', listEventsHandler);
router.get('/search', searchEventsHandler);
router.get('/admin/overview', authenticate, requireAdmin, adminOverviewHandler);
router.get('/:id', getEventHandler);

router.post('/', authenticate, requireAdmin, createEventHandler);
router.put('/:id', authenticate, requireAdmin, updateEventHandler);
router.delete('/:id', authenticate, requireAdmin, deleteEventHandler);
router.post('/:id/add-seats', authenticate, requireAdmin, addSeatsHandler);
router.post('/:id/book', authenticate, bookEventHandler);

export default router;
