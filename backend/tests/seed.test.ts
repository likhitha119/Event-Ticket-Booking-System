import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { seedEvents } from '../prisma/seedData';

const prisma = new PrismaClient();

describe('Event Seed Data', () => {
  beforeEach(async () => {
    await prisma.ticket.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('seeds at least 28 realistic upcoming events across all 10 categories without duplicates', async () => {
    const firstRun = await seedEvents(prisma);
    expect(firstRun.length).toBeGreaterThanOrEqual(28);

    const stored = await prisma.event.findMany();
    expect(stored.length).toBeGreaterThanOrEqual(28);

    const categories = new Set(stored.map((e) => e.category));
    expect(categories).toEqual(
      new Set([
        'Music',
        'Technology',
        'Sports',
        'Theatre',
        'Comedy',
        'Workshop',
        'Cultural',
        'College',
        'Business',
        'Dance & Entertainment',
      ]),
    );

    // Every seeded event must have city, INR pricing, future date, and ACTIVE status
    for (const ev of stored) {
      expect(ev.city.length).toBeGreaterThan(1);
      expect(ev.dateTime.getTime()).toBeGreaterThan(Date.now());
      expect(ev.status).toBe('ACTIVE');
      expect(ev.ticketPrice).toBeGreaterThan(0);
    }

    // Re-running seed must be idempotent without duplicate event codes or overwriting edits
    await prisma.event.update({
      where: { eventCode: stored[0].eventCode },
      data: { availableSeats: stored[0].availableSeats - 5 },
    });
    await seedEvents(prisma);
    const afterSecondRun = await prisma.event.count();
    expect(afterSecondRun).toBe(stored.length);

    const preserved = await prisma.event.findUnique({
      where: { eventCode: stored[0].eventCode },
    });
    expect(preserved?.availableSeats).toBe(stored[0].availableSeats - 5);
  });
});
