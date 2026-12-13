import { Prisma } from '@prisma/client';
import prisma from '../utils/prisma';
import { AppError } from '../utils/errors';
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
      category: input.category,
      description: input.description || null,
      imageUrl: input.imageUrl || null,
      dateTime: input.dateTime,
      ticketPrice: input.ticketPrice,
      totalSeats: input.totalSeats,
      availableSeats: input.totalSeats,
    },
  });
}

export async function listUpcomingEvents() {
  return prisma.event.findMany({
    where: {
      dateTime: {
        gt: new Date(),
      },
    },
    orderBy: { dateTime: 'asc' },
  });
}

export async function listAllEventsWithStats() {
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
        select: { id: true, name: true, eventCode: true, dateTime: true, venue: true },
      },
    },
  });

  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
  const totalAvailableSeats = events.reduce((sum, ev) => sum + ev.availableSeats, 0);
  const totalRevenue = confirmedBookings.reduce((sum, b) => sum + b.totalPrice, 0);

  return {
    summary: {
      totalEvents: events.length,
      totalBookings: confirmedBookings.length,
      totalAvailableSeats,
      totalRevenue,
    },
    events,
    bookings,
  };
}

export async function searchEvents(filters: SearchEventsInput) {
  const now = new Date();
  const andConditions: Prisma.EventWhereInput[] = [
    {
      dateTime: {
        gt: filters.startDate && filters.startDate > now ? filters.startDate : now,
        ...(filters.endDate ? { lte: filters.endDate } : {}),
      },
    },
  ];

  if (filters.q) {
    andConditions.push({
      OR: [
        { name: { contains: filters.q } },
        { venue: { contains: filters.q } },
        { category: { contains: filters.q } },
        { eventCode: { contains: filters.q } },
      ],
    });
  }

  if (filters.name) {
    andConditions.push({ name: { contains: filters.name } });
  }

  if (filters.venue) {
    andConditions.push({ venue: { contains: filters.venue } });
  }

  if (filters.category) {
    andConditions.push({ category: { contains: filters.category } });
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
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.description !== undefined ? { description: input.description || null } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl || null } : {}),
        ...(input.dateTime !== undefined ? { dateTime: input.dateTime } : {}),
        ...(input.ticketPrice !== undefined ? { ticketPrice: input.ticketPrice } : {}),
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
