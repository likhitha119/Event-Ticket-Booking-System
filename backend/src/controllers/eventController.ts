import { Request, Response, NextFunction } from 'express';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
} from '../validators/eventValidator';
import {
  addSeatsToEvent,
  createEvent,
  deleteEvent,
  getEventById,
  listAllEventsWithStats,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from '../services/eventService';

export async function createEventHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createEventSchema.parse(req.body);
    const event = await createEvent(parsed);
    res.status(201).json({ event });
  } catch (error) {
    next(error);
  }
}

export async function listEventsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const events = await listUpcomingEvents();
    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}

export async function adminOverviewHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const overview = await listAllEventsWithStats();
    res.status(200).json(overview);
  } catch (error) {
    next(error);
  }
}

export async function searchEventsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = searchEventsSchema.parse(req.query);
    const events = await searchEvents(parsed);
    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}

export async function getEventHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const event = await getEventById(String(req.params.id));
    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

export async function updateEventHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = updateEventSchema.parse(req.body);
    const event = await updateEvent(String(req.params.id), parsed);
    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

export async function deleteEventHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await deleteEvent(String(req.params.id));
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function addSeatsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = addSeatsSchema.parse(req.body);
    const event = await addSeatsToEvent(String(req.params.id), parsed.seats);
    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}
