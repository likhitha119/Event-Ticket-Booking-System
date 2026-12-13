import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { PrismaClient, Role } from '@prisma/client';
import app from '../src/app';

const prisma = new PrismaClient();

describe('Event APIs', () => {
  let adminToken: string;
  let userToken: string;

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
        email: 'admin@test.local',
        password: adminPassword,
        role: Role.ADMIN,
      },
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@test.local',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.body.token;

    const userReg = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@test.local',
      password: 'UserPass123!',
    });
    userToken = userReg.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows admin to create an event', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-TECH-01',
        name: 'Global Tech Summit',
        venue: 'Grand Convention Center',
        category: 'Technology',
        dateTime: futureDate(10),
        ticketPrice: 149.99,
        totalSeats: 200,
      });

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      eventCode: 'EVT-TECH-01',
      name: 'Global Tech Summit',
      venue: 'Grand Convention Center',
      category: 'Technology',
      ticketPrice: 149.99,
      totalSeats: 200,
      availableSeats: 200,
    });
  });

  it('prevents normal users from creating events (403 Forbidden)', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'EVT-USER-01',
        name: 'Unauthorized Event',
        venue: 'City Hall',
        category: 'Music',
        dateTime: futureDate(5),
        ticketPrice: 50,
        totalSeats: 100,
      });

    expect(res.status).toBe(403);
  });

  it('rejects duplicate event code with 409 Conflict', async () => {
    const payload = {
      eventCode: 'EVT-DUP-01',
      name: 'Indie Music Night',
      venue: 'Starlight Arena',
      category: 'Music',
      dateTime: futureDate(7),
      ticketPrice: 75,
      totalSeats: 150,
    };

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...payload, name: 'Another Event Name' });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/event code/i);
  });

  it('validates event creation inputs', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: '',
        name: 'Bad Event',
        venue: 'Somewhere',
        category: 'Music',
        dateTime: futureDate(7),
        ticketPrice: -10,
        totalSeats: 0,
      });

    expect(res.status).toBe(400);
  });

  it('allows admin to update an event', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-UPD-01',
        name: 'Original Title',
        venue: 'Old Venue',
        category: 'Conference',
        dateTime: futureDate(12),
        ticketPrice: 90,
        totalSeats: 100,
      });

    const eventId = created.body.event.id;
    const res = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Updated Title',
        venue: 'New Grand Venue',
        ticketPrice: 120,
        totalSeats: 120,
      });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      name: 'Updated Title',
      venue: 'New Grand Venue',
      ticketPrice: 120,
      totalSeats: 120,
      availableSeats: 120,
    });
  });

  it('allows admin to delete an event', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-DEL-01',
        name: 'Temporary Event',
        venue: 'Studio B',
        category: 'Workshop',
        dateTime: futureDate(6),
        ticketPrice: 40,
        totalSeats: 50,
      });

    const eventId = created.body.event.id;
    const delRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delRes.status).toBe(200);

    const getRes = await request(app).get(`/api/events/${eventId}`);
    expect(getRes.status).toBe(404);
  });

  it('allows admin to add seats to an existing event', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SEATS-01',
        name: 'Jazz Evening',
        venue: 'Blue Note Hall',
        category: 'Music',
        dateTime: futureDate(8),
        ticketPrice: 65,
        totalSeats: 50,
      });

    const eventId = created.body.event.id;
    const res = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 25 });

    expect(res.status).toBe(200);
    expect(res.body.event.totalSeats).toBe(75);
    expect(res.body.event.availableSeats).toBe(75);
  });

  it('lists only upcoming events in GET /api/events and excludes past events', async () => {
    await prisma.event.create({
      data: {
        eventCode: 'EVT-PAST-01',
        name: 'Past Gala',
        venue: 'Old Hall',
        category: 'Arts',
        dateTime: pastDate(2),
        ticketPrice: 80,
        totalSeats: 100,
        availableSeats: 100,
      },
    });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-FUT-01',
        name: 'Upcoming Gala',
        venue: 'New Hall',
        category: 'Arts',
        dateTime: futureDate(5),
        ticketPrice: 80,
        totalSeats: 100,
      });

    const res = await request(app).get('/api/events');
    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0].eventCode).toBe('EVT-FUT-01');
  });

  it('searches and filters events by name, venue, category, date range, and price range', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SRCH-1',
        name: 'Symphony Orchestra Live',
        venue: 'Symphony Hall',
        category: 'Music',
        dateTime: futureDate(5),
        ticketPrice: 120,
        totalSeats: 300,
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SRCH-2',
        name: 'AI Developers Conference',
        venue: 'Tech Hub',
        category: 'Technology',
        dateTime: futureDate(15),
        ticketPrice: 250,
        totalSeats: 500,
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SRCH-3',
        name: 'Acoustic Coffee Session',
        venue: 'Downtown Lounge',
        category: 'Music',
        dateTime: futureDate(25),
        ticketPrice: 35,
        totalSeats: 60,
      });

    const byCategoryAndPrice = await request(app)
      .get('/api/events/search')
      .query({ category: 'Music', minPrice: 50, maxPrice: 150 });
    expect(byCategoryAndPrice.status).toBe(200);
    expect(byCategoryAndPrice.body.events).toHaveLength(1);
    expect(byCategoryAndPrice.body.events[0].eventCode).toBe('EVT-SRCH-1');

    const byNameAndVenue = await request(app)
      .get('/api/events/search')
      .query({ name: 'Developers', venue: 'Tech Hub' });
    expect(byNameAndVenue.status).toBe(200);
    expect(byNameAndVenue.body.events).toHaveLength(1);
    expect(byNameAndVenue.body.events[0].eventCode).toBe('EVT-SRCH-2');

    const byDateRange = await request(app)
      .get('/api/events/search')
      .query({ startDate: futureDate(10), endDate: futureDate(20) });
    expect(byDateRange.status).toBe(200);
    expect(byDateRange.body.events).toHaveLength(1);
    expect(byDateRange.body.events[0].eventCode).toBe('EVT-SRCH-2');
  });

  it('rejects reducing totalSeats below booked seats and rejects invalid add-seats count', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-EDGE-01',
        name: 'Edge Case Summit',
        venue: 'Hall A',
        category: 'Technology',
        dateTime: futureDate(10),
        ticketPrice: 100,
        totalSeats: 10,
      });

    const eventId = created.body.event.id;

    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 6 });

    const invalidUpdate = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 4 });
    expect(invalidUpdate.status).toBe(400);

    const invalidSeats = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 });
    expect(invalidSeats.status).toBe(400);
  });

  it('provides admin overview with event and booking statistics for admins only', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-ADMIN-OV',
        name: 'Admin Overview Gala',
        venue: 'Main Ballroom',
        category: 'Arts',
        dateTime: futureDate(5),
        ticketPrice: 50,
        totalSeats: 20,
      });

    await request(app)
      .post(`/api/events/${created.body.event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    const userDenied = await request(app)
      .get('/api/events/admin/overview')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userDenied.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/events/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.summary).toMatchObject({
      totalEvents: 1,
      totalBookings: 1,
      totalAvailableSeats: 17,
      totalRevenue: 0,
    });
    expect(adminRes.body.bookings).toHaveLength(1);
  });

  it('filters events by city and excludes cancelled events from public listing', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-CITY-MUM',
        name: 'Mumbai Jazz Night',
        venue: 'NCPA Tata Theatre',
        city: 'Mumbai',
        category: 'Music',
        dateTime: futureDate(8),
        ticketPrice: 999,
        totalSeats: 100,
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-CITY-BLR',
        name: 'Bengaluru Tech Connect',
        venue: 'BIEC Hall',
        city: 'Bengaluru',
        category: 'Technology',
        dateTime: futureDate(9),
        ticketPrice: 1499,
        totalSeats: 200,
        status: 'CANCELLED',
      });

    const citySearch = await request(app)
      .get('/api/events/search')
      .query({ city: 'Mumbai' });
    expect(citySearch.status).toBe(200);
    expect(citySearch.body.events).toHaveLength(1);
    expect(citySearch.body.events[0].city).toBe('Mumbai');

    const upcoming = await request(app).get('/api/events');
    expect(upcoming.status).toBe(200);
    expect(upcoming.body.events.some((e: { eventCode: string }) => e.eventCode === 'EVT-CITY-BLR')).toBe(
      false,
    );
  });
});
