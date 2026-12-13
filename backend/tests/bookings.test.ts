import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { PrismaClient, Role } from '@prisma/client';
import app from '../src/app';

const prisma = new PrismaClient();

describe('Booking & Cancellation APIs', () => {
  let adminToken: string;
  let userOneToken: string;
  let userTwoToken: string;
  let upcomingEventId: string;
  let pastEventId: string;

  const futureDate = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const pastDate = (daysAgo: number) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const adminPassword = await bcrypt.hash('AdminPass123!', 10);
    await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'admin@bookingtest.local',
        password: adminPassword,
        role: Role.ADMIN,
      },
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@bookingtest.local',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.body.token;

    const u1 = await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'user1@bookingtest.local',
      password: 'UserPass123!',
    });
    userOneToken = u1.body.token;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'user2@bookingtest.local',
      password: 'UserPass123!',
    });
    userTwoToken = u2.body.token;

    const upcomingRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-BOOK-01',
        name: 'Rock Arena Tour',
        venue: 'Metro Stadium',
        category: 'Music',
        dateTime: futureDate(10),
        ticketPrice: 45.5,
        totalSeats: 10,
      });
    upcomingEventId = upcomingRes.body.event.id;

    const pastEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-BOOK-PAST',
        name: 'Past Concert',
        venue: 'Old Theater',
        category: 'Music',
        dateTime: pastDate(1),
        ticketPrice: 30,
        totalSeats: 20,
        availableSeats: 20,
      },
    });
    pastEventId = pastEvent.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates a pending reservation with seat hold, calculates total price, and decrements available seats', async () => {
    const res = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      eventId: upcomingEventId,
      tickets: 3,
      totalPrice: 136.5,
      status: 'PENDING',
    });

    const eventAfter = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(eventAfter?.availableSeats).toBe(7);
  });

  it('rejects zero, negative, and decimal ticket counts and preserves available seats', async () => {
    for (const invalidTickets of [0, -2, 1.5, 'two']) {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: invalidTickets });

      expect(res.status).toBe(400);
    }

    const eventAfter = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(eventAfter?.availableSeats).toBe(10);
  });

  it('rejects booking more tickets than available without changing available seats', async () => {
    const res = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 15 });

    expect([400, 409]).toContain(res.status);
    expect(res.body.message).toMatch(/available seats|enough/i);

    const eventAfter = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(eventAfter?.availableSeats).toBe(10);
  });

  it('rejects booking a past event', async () => {
    const res = await request(app)
      .post(`/api/events/${pastEventId}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/past|started/i);
  });

  it('allows authenticated user to view their bookings via GET /api/bookings/me', async () => {
    await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 2 });

    await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userTwoToken}`)
      .send({ tickets: 1 });

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userOneToken}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].tickets).toBe(2);
    expect(res.body.bookings[0].event.eventCode).toBe('EVT-BOOK-01');
  });

  it('prevents another user from cancelling someone else’s booking', async () => {
    const bookingRes = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 2 });

    const bookingId = bookingRes.body.booking.id;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userTwoToken}`);

    expect(cancelRes.status).toBe(403);

    const eventAfter = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(eventAfter?.availableSeats).toBe(8);
  });

  it('cancels booking, restores available seats, and rejects double cancellation', async () => {
    const bookingRes = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ tickets: 4 });

    const bookingId = bookingRes.body.booking.id;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userOneToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('CANCELLED');

    const eventAfter = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(eventAfter?.availableSeats).toBe(10);

    const doubleCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userOneToken}`);

    expect(doubleCancel.status).toBe(400);
    expect(doubleCancel.body.message).toMatch(/already cancelled/i);
  });

  it('rejects cancellation after the event has already started', async () => {
    const userOne = await prisma.user.findUnique({ where: { email: 'user1@bookingtest.local' } });
    const pastBooking = await prisma.booking.create({
      data: {
        userId: userOne!.id,
        eventId: pastEventId,
        tickets: 2,
        totalPrice: 60,
        status: 'CONFIRMED',
      },
    });

    const cancelRes = await request(app)
      .post(`/api/bookings/${pastBooking.id}/cancel`)
      .set('Authorization', `Bearer ${userOneToken}`);

    expect(cancelRes.status).toBe(400);
    expect(cancelRes.body.message).toMatch(/started|past/i);
  });

  it('prevents concurrent booking requests from overselling available seats', async () => {
    const limitedEventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-CONC-01',
        name: 'Limited VIP Show',
        venue: 'VIP Lounge',
        category: 'Music',
        dateTime: futureDate(5),
        ticketPrice: 100,
        totalSeats: 5,
      });
    const limitedEventId = limitedEventRes.body.event.id;

    // 5 concurrent users each trying to book 2 seats when only 5 exist -> at most 2 can succeed (4 seats), never > 5
    const tokens = [userOneToken, userTwoToken, userOneToken, userTwoToken, userOneToken];
    const results = await Promise.all(
      tokens.map((token) =>
        request(app)
          .post(`/api/events/${limitedEventId}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 2 }),
      ),
    );

    const successes = results.filter((r) => r.status === 201);
    const failures = results.filter((r) => r.status !== 201);

    expect(successes.length).toBe(2);
    expect(failures.length).toBe(3);

    const finalEvent = await prisma.event.findUnique({ where: { id: limitedEventId } });
    expect(finalEvent?.availableSeats).toBe(1);

    const totalBookedTickets = await prisma.booking.aggregate({
      where: { eventId: limitedEventId, status: { in: ['PENDING', 'CONFIRMED'] } },
      _sum: { tickets: true },
    });
    expect(totalBookedTickets._sum.tickets).toBe(4);
  });
});
