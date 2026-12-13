import { BookingStatus, EventStatus, PaymentStatus, Prisma } from '@prisma/client';
import prisma from '../utils/prisma';
import { AppError } from '../utils/errors';
import { releaseExpiredReservations } from './bookingService';
import {
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from '../validators/eventValidator';

export async function createEvent(input: CreateEventInput) {
  const existing = await prisma.event.findUnique({
    where: { eventCode: input.eventCode },
  });

  if (existing) {
    throw new AppError(`Event code "${input.eventCode}" already exists`, 409);
  }

  return prisma.event.create({
    data: {
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      city: input.city || 'Bengaluru',
      category: input.category,
      description: input.description || null,
      imageUrl: input.imageUrl || null,
      dateTime: input.dateTime,
      ticketPrice: input.ticketPrice,
      totalSeats: input.totalSeats,
      availableSeats: input.totalSeats,
      status: input.status || EventStatus.ACTIVE,
    },
  });
}

export async function listUpcomingEvents() {
  await releaseExpiredReservations();
  return prisma.event.findMany({
    where: {
      status: EventStatus.ACTIVE,
      dateTime: {
        gt: new Date(),
      },
    },
    orderBy: { dateTime: 'asc' },
  });
}

export async function listAllEventsWithStats() {
  await releaseExpiredReservations();
  const events = await prisma.event.findMany({
    orderBy: { dateTime: 'desc' },
    include: {
      _count: {
        select: { bookings: true },
      },
    },
  });

  const bookings = await prisma.booking.findMany({
    orderBy: { bookedAt: 'desc' },
    include: {
      user: {
        select: { id: true, name: true, email: true },
      },
      event: {
        select: { id: true, name: true, eventCode: true, dateTime: true, venue: true, city: true },
      },
      payments: {
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  const payments = await prisma.payment.findMany({
    orderBy: { createdAt: 'desc' },
  });

  const totalConfirmedBookings = bookings.filter((b) => b.status === BookingStatus.CONFIRMED).length;
  const totalPendingBookings = bookings.filter((b) => b.status === BookingStatus.PENDING).length;
  const totalCancelledBookings = bookings.filter((b) => b.status === BookingStatus.CANCELLED).length;
  const totalExpiredBookings = bookings.filter((b) => b.status === BookingStatus.EXPIRED).length;
  const pendingPayments = payments.filter((p) => p.paymentStatus === PaymentStatus.PENDING).length;
  const totalAvailableSeats = events.reduce((sum, ev) => sum + ev.availableSeats, 0);
  // Only verified successful payments count toward revenue (pending, failed, and refunded are excluded).
  const totalRevenue = payments
    .filter((p) => p.paymentStatus === PaymentStatus.SUCCESS)
    .reduce((sum, p) => sum + p.amount, 0);

  return {
    summary: {
      totalEvents: events.length,
      totalBookings: bookings.length,
      totalConfirmedBookings,
      totalPendingBookings,
      totalCancelledBookings,
      totalExpiredBookings,
      pendingPayments,
      totalAvailableSeats,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
    },
    events,
    bookings,
    payments,
  };
}

export async function searchEvents(filters: SearchEventsInput) {
  await releaseExpiredReservations();
  const now = new Date();
  const isPostgres = (process.env.DATABASE_URL || '').startsWith('postgres');
  const containsText = (value: string) =>
    (isPostgres ? { contains: value, mode: 'insensitive' } : { contains: value }) as Prisma.StringFilter;

  const andConditions: Prisma.EventWhereInput[] = [
    {
      status: EventStatus.ACTIVE,
      dateTime: {
        gt: filters.startDate && filters.startDate > now ? filters.startDate : now,
        ...(filters.endDate ? { lte: filters.endDate } : {}),
      },
    },
  ];

  if (filters.q) {
    andConditions.push({
      OR: [
        { name: containsText(filters.q) },
        { venue: containsText(filters.q) },
        { city: containsText(filters.q) },
        { category: containsText(filters.q) },
        { eventCode: containsText(filters.q) },
      ],
    });
  }

  if (filters.name) {
    andConditions.push({ name: containsText(filters.name) });
  }

  if (filters.venue) {
    andConditions.push({ venue: containsText(filters.venue) });
  }

  if (filters.city) {
    andConditions.push({ city: containsText(filters.city) });
  }

  if (filters.category) {
    andConditions.push({ category: containsText(filters.category) });
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    andConditions.push({
      ticketPrice: {
        ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
        ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
      },
    });
  }

  return prisma.event.findMany({
    where: { AND: andConditions },
    orderBy: { dateTime: 'asc' },
  });
}

export async function getEventById(id: string) {
  await releaseExpiredReservations();
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) {
    throw new AppError('Event not found', 404);
  }
  return event;
}

export async function updateEvent(id: string, input: UpdateEventInput) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.event.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    if (input.eventCode && input.eventCode !== existing.eventCode) {
      const conflict = await tx.event.findUnique({
        where: { eventCode: input.eventCode },
      });
      if (conflict) {
        throw new AppError(`Event code "${input.eventCode}" already exists`, 409);
      }
    }

    let nextTotalSeats = existing.totalSeats;
    let nextAvailableSeats = existing.availableSeats;

    if (input.totalSeats !== undefined) {
      const bookedSeats = existing.totalSeats - existing.availableSeats;
      if (input.totalSeats < bookedSeats) {
        throw new AppError(
          `Cannot reduce total seats below already booked seats (${bookedSeats})`,
          400,
        );
      }
      nextTotalSeats = input.totalSeats;
      nextAvailableSeats = input.totalSeats - bookedSeats;
    }

    return tx.event.update({
      where: { id },
      data: {
        ...(input.eventCode !== undefined ? { eventCode: input.eventCode } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.venue !== undefined ? { venue: input.venue } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.description !== undefined ? { description: input.description || null } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl || null } : {}),
        ...(input.dateTime !== undefined ? { dateTime: input.dateTime } : {}),
        ...(input.ticketPrice !== undefined ? { ticketPrice: input.ticketPrice } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        totalSeats: nextTotalSeats,
        availableSeats: nextAvailableSeats,
      },
    });
  });
}

export async function deleteEvent(id: string) {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Event not found', 404);
  }

  await prisma.event.delete({ where: { id } });
  return { message: 'Event deleted successfully' };
}

export async function addSeatsToEvent(id: string, seats: number) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.event.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    return tx.event.update({
      where: { id },
      data: {
        totalSeats: { increment: seats },
        availableSeats: { increment: seats },
      },
    });
  });
}
