import { BookingStatus, EventStatus, PaymentStatus, Prisma, TicketStatus } from '@prisma/client';
import prisma from '../utils/prisma';
import { AppError } from '../utils/errors';

const MAX_TX_RETRIES = 6;

export function getHoldMinutes(): number {
  const parsed = Number(process.env.RESERVATION_HOLD_MINUTES || 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 10;
}

export async function withSqliteRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < MAX_TX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const isRetryable =
        (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') ||
        (error instanceof Error &&
          (error.message.includes('SQLITE_BUSY') ||
            error.message.includes('database is locked') ||
            error.message.includes('Transaction failed due to a write conflict')));

      if (!isRetryable || attempt === MAX_TX_RETRIES - 1) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
    }
  }
  throw new Error('Transaction retry limit reached');
}

/**
 * Releases expired PENDING reservations and atomically restores held seats.
 */
export async function releaseExpiredReservations(): Promise<number> {
  const now = new Date();
  const expired = await prisma.booking.findMany({
    where: {
      status: BookingStatus.PENDING,
      expiresAt: { lte: now },
    },
    select: {
      id: true,
      eventId: true,
      tickets: true,
    },
  });

  if (expired.length === 0) return 0;

  let releasedCount = 0;
  for (const item of expired) {
    const released = await withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const updated = await tx.booking.updateMany({
          where: {
            id: item.id,
            status: BookingStatus.PENDING,
            expiresAt: { lte: new Date() },
          },
          data: {
            status: BookingStatus.EXPIRED,
          },
        });

        if (updated.count === 0) {
          return false;
        }

        await tx.event.update({
          where: { id: item.eventId },
          data: {
            availableSeats: { increment: item.tickets },
          },
        });

        await tx.payment.updateMany({
          where: {
            bookingId: item.id,
            paymentStatus: PaymentStatus.PENDING,
          },
          data: {
            paymentStatus: PaymentStatus.FAILED,
            failureReason: 'Reservation expired before payment completion',
          },
        });

        return true;
      }),
    );

    if (released) releasedCount += 1;
  }

  return releasedCount;
}

export async function bookTickets(userId: string, eventId: string, tickets: number) {
  await releaseExpiredReservations();

  return withSqliteRetry(() =>
    prisma.$transaction(async (tx) => {
      const now = new Date();

      // Atomic conditional decrement guarantees concurrent requests cannot oversell seats.
      const updated = await tx.event.updateMany({
        where: {
          id: eventId,
          status: EventStatus.ACTIVE,
          dateTime: { gt: now },
          availableSeats: { gte: tickets },
        },
        data: {
          availableSeats: { decrement: tickets },
        },
      });

      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new AppError('Event not found', 404);
      }

      if (updated.count === 0) {
        if (event.status !== EventStatus.ACTIVE) {
          throw new AppError('This event is not open for booking', 400);
        }
        if (event.dateTime <= now) {
          throw new AppError('Past events cannot be booked', 400);
        }
        throw new AppError(
          `Not enough available seats. Only ${event.availableSeats} seat(s) remaining`,
          409,
        );
      }

      const totalPrice = Math.round(event.ticketPrice * tickets * 100) / 100;
      const expiresAt = new Date(Date.now() + getHoldMinutes() * 60 * 1000);

      const booking = await tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: BookingStatus.PENDING,
          expiresAt,
        },
        include: {
          event: true,
          payments: {
            orderBy: { createdAt: 'desc' },
          },
          issuedTickets: {
            orderBy: { unitIndex: 'asc' },
          },
        },
      });

      return booking;
    }),
  );
}

export async function getUserBookings(userId: string) {
  await releaseExpiredReservations();

  return prisma.booking.findMany({
    where: { userId },
    orderBy: { bookedAt: 'desc' },
    include: {
      event: true,
      payments: {
        orderBy: { createdAt: 'desc' },
      },
      issuedTickets: {
        orderBy: { unitIndex: 'asc' },
      },
    },
  });
}

export async function getBookingById(userId: string, bookingId: string, isAdmin = false) {
  await releaseExpiredReservations();

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      event: true,
      user: {
        select: { id: true, name: true, email: true },
      },
      payments: {
        orderBy: { createdAt: 'desc' },
      },
      issuedTickets: {
        orderBy: { unitIndex: 'asc' },
      },
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.userId !== userId && !isAdmin) {
    throw new AppError('You are not authorized to access this booking', 403);
  }

  return booking;
}

export async function cancelBooking(userId: string, bookingId: string) {
  await releaseExpiredReservations();

  return withSqliteRetry(() =>
    prisma.$transaction(async (tx) => {
      const existing = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!existing) {
        throw new AppError('Booking not found', 404);
      }

      if (existing.userId !== userId) {
        throw new AppError('You are not authorized to cancel this booking', 403);
      }

      if (existing.status === BookingStatus.CANCELLED) {
        throw new AppError('Booking is already cancelled', 400);
      }

      if (existing.status === BookingStatus.EXPIRED) {
        throw new AppError('Expired reservation cannot be cancelled', 400);
      }

      if (existing.event.dateTime <= new Date()) {
        throw new AppError('Cannot cancel a booking after the event has started', 400);
      }

      const updatedCount = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.PENDING] },
        },
        data: {
          status: BookingStatus.CANCELLED,
        },
      });

      if (updatedCount.count === 0) {
        throw new AppError('Booking is already cancelled', 400);
      }

      await tx.event.update({
        where: { id: existing.eventId },
        data: {
          availableSeats: { increment: existing.tickets },
        },
      });

      await tx.payment.updateMany({
        where: {
          bookingId,
          paymentStatus: PaymentStatus.SUCCESS,
        },
        data: {
          paymentStatus: PaymentStatus.REFUNDED,
        },
      });

      await tx.payment.updateMany({
        where: {
          bookingId,
          paymentStatus: PaymentStatus.PENDING,
        },
        data: {
          paymentStatus: PaymentStatus.FAILED,
          failureReason: 'Booking cancelled by user',
        },
      });

      await tx.ticket.updateMany({
        where: { bookingId },
        data: { status: TicketStatus.CANCELLED },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: {
          event: true,
          payments: { orderBy: { createdAt: 'desc' } },
          issuedTickets: { orderBy: { unitIndex: 'asc' } },
        },
      });
    }),
  );
}
