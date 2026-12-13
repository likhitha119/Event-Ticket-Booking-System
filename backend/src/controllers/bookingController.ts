import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { bookTicketsSchema } from '../validators/bookingValidator';
import {
  bookTickets,
  cancelBooking,
  getBookingById,
  getUserBookings,
} from '../services/bookingService';
import { generateBookingTicketPdf } from '../services/ticketService';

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

export async function getBookingByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await getBookingById(
      req.user!.userId,
      String(req.params.id),
      req.user!.role === Role.ADMIN,
    );
    res.status(200).json({ booking });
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

export async function downloadBookingTicketHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { buffer, filename } = await generateBookingTicketPdf(
      req.user!.userId,
      String(req.params.id),
      req.user!.role === Role.ADMIN,
    );

    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
    res.status(200).send(buffer);
  } catch (error) {
    next(error);
  }
}
