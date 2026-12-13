import { Request, Response, NextFunction } from 'express';
import { bookTicketsSchema } from '../validators/bookingValidator';
import { bookTickets, cancelBooking, getUserBookings } from '../services/bookingService';

export async function bookEventHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = bookTicketsSchema.parse(req.body);
    const booking = await bookTickets(req.user!.userId, String(req.params.id), parsed.tickets);
    res.status(201).json({ booking });
  } catch (error) {
    next(error);
  }
}

export async function getMyBookingsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const bookings = await getUserBookings(req.user!.userId);
    res.status(200).json({ bookings });
  } catch (error) {
    next(error);
  }
}

export async function cancelBookingHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await cancelBooking(req.user!.userId, String(req.params.id));
    res.status(200).json({ booking });
  } catch (error) {
    next(error);
  }
}
