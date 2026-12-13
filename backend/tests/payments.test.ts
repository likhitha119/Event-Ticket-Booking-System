import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { PrismaClient, Role } from '@prisma/client';
import app from '../src/app';

const prisma = new PrismaClient();

describe('Reservation Expiry & UPI Payment Flow', () => {
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;
  let eventId: string;

  const futureDate = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await prisma.ticket.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const adminPassword = await bcrypt.hash('AdminPass123!', 10);
    await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'admin@paytest.local',
        password: adminPassword,
        role: Role.ADMIN,
      },
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@paytest.local',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.body.token;

    const u1 = await request(app).post('/api/auth/register').send({
      name: 'Priya Sharma',
      email: 'priya@paytest.local',
      password: 'Password123!',
    });
    userToken = u1.body.token;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'Rohan Verma',
      email: 'rohan@paytest.local',
      password: 'Password123!',
    });
    otherUserToken = u2.body.token;

    const evtRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-PAY-01',
        name: 'Bengaluru Indie Fest',
        venue: 'Phoenix Courtyard',
        city: 'Bengaluru',
        category: 'Music',
        dateTime: futureDate(10),
        ticketPrice: 500,
        totalSeats: 20,
      });
    eventId = evtRes.body.event.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates a PENDING reservation with seat hold, processes successful UPI mock payment, confirms booking, and generates tickets', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.status).toBe('PENDING');
    expect(bookRes.body.booking.expiresAt).toBeTruthy();

    const eventHeld = await prisma.event.findUnique({ where: { id: eventId } });
    expect(eventHeld?.availableSeats).toBe(18);

    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        bookingId: bookRes.body.booking.id,
        paymentMethod: 'UPI_ID',
        upiId: 'priya@okaxis',
      });

    expect(orderRes.status).toBe(201);
    expect(orderRes.body.payment.paymentStatus).toBe('PENDING');
    expect(orderRes.body.payment.currency).toBe('INR');
    expect(orderRes.body.payment.amount).toBe(1000);
    expect(orderRes.body.upiUri).toContain('upi://pay');

    const sandboxRes = await request(app)
      .post('/api/payments/sandbox-callback')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ paymentId: orderRes.body.payment.id, outcome: 'SUCCESS' });
    expect(sandboxRes.status).toBe(200);

    const verifyRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${userToken}`)
      .send(sandboxRes.body);

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.booking.status).toBe('CONFIRMED');
    expect(verifyRes.body.payment.paymentStatus).toBe('SUCCESS');
    expect(verifyRes.body.booking.issuedTickets).toHaveLength(2);

    const statusRes = await request(app)
      .get(`/api/payments/${orderRes.body.payment.id}/status`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.payment.paymentStatus).toBe('SUCCESS');

    const overviewRes = await request(app)
      .get('/api/events/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overviewRes.body.summary.totalRevenue).toBe(1000);
    expect(overviewRes.body.summary.totalConfirmedBookings).toBe(1);
  });

  it('rejects invalid payment signature and does not confirm booking', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        bookingId: bookRes.body.booking.id,
        paymentMethod: 'GPAY',
      });

    const badVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        paymentId: orderRes.body.payment.id,
        orderId: orderRes.body.payment.orderId,
        transactionReference: 'UTRFAKE12345',
        signature: 'invalid-signature',
        outcome: 'SUCCESS',
      });

    expect(badVerify.status).toBe(400);
    expect(badVerify.body.message).toMatch(/signature/i);

    const bookingAfter = await prisma.booking.findUnique({
      where: { id: bookRes.body.booking.id },
    });
    expect(bookingAfter?.status).toBe('PENDING');
  });

  it('handles failed UPI payment without confirming booking and allows retry', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    const order1 = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookingId: bookRes.body.booking.id, paymentMethod: 'PHONEPE' });

    const failCallback = await request(app)
      .post('/api/payments/sandbox-callback')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ paymentId: order1.body.payment.id, outcome: 'FAILED' });

    const failVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${userToken}`)
      .send(failCallback.body);

    expect(failVerify.status).toBe(402);
    expect(failVerify.body.payment.paymentStatus).toBe('FAILED');
    expect(failVerify.body.booking.status).toBe('PENDING');

    // Failed payment must NOT count toward revenue
    const overviewAfterFail = await request(app)
      .get('/api/events/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overviewAfterFail.body.summary.totalRevenue).toBe(0);

    // Retry payment with a new order and succeed
    const order2 = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookingId: bookRes.body.booking.id, paymentMethod: 'PAYTM' });

    const okCallback = await request(app)
      .post('/api/payments/sandbox-callback')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ paymentId: order2.body.payment.id, outcome: 'SUCCESS' });

    const okVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${userToken}`)
      .send(okCallback.body);

    expect(okVerify.status).toBe(200);
    expect(okVerify.body.booking.status).toBe('CONFIRMED');
    expect(okVerify.body.booking.issuedTickets).toHaveLength(2);
  });

  it('prevents duplicate payment verification and duplicate ticket generation', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookingId: bookRes.body.booking.id, paymentMethod: 'UPI_QR' });

    const cb = await request(app)
      .post('/api/payments/sandbox-callback')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ paymentId: orderRes.body.payment.id, outcome: 'SUCCESS' });

    const firstVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${userToken}`)
      .send(cb.body);
    expect(firstVerify.status).toBe(200);

    const duplicateVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${userToken}`)
      .send(cb.body);
    expect(duplicateVerify.status).toBe(409);

    const ticketCount = await prisma.ticket.count({
      where: { bookingId: bookRes.body.booking.id },
    });
    expect(ticketCount).toBe(2);
  });

  it('prevents another user from creating or viewing someone else’s payment', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    const badOrder = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${otherUserToken}`)
      .send({ bookingId: bookRes.body.booking.id, paymentMethod: 'UPI_ID', upiId: 'rohan@okicici' });

    expect(badOrder.status).toBe(403);

    const validOrder = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookingId: bookRes.body.booking.id, paymentMethod: 'UPI_ID', upiId: 'priya@okaxis' });
    expect(validOrder.status).toBe(201);

    const badStatus = await request(app)
      .get(`/api/payments/${validOrder.body.payment.id}/status`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(badStatus.status).toBe(403);
  });

  it('expires unpaid reservations past expiresAt and restores available seats', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 });

    expect(bookRes.status).toBe(201);
    let ev = await prisma.event.findUnique({ where: { id: eventId } });
    expect(ev?.availableSeats).toBe(15);

    // Backdate expiresAt to simulate expired hold
    await prisma.booking.update({
      where: { id: bookRes.body.booking.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    // Listing events or fetching bookings triggers expiry sweep and restores seats
    const eventsRes = await request(app).get('/api/events');
    expect(eventsRes.status).toBe(200);

    ev = await prisma.event.findUnique({ where: { id: eventId } });
    expect(ev?.availableSeats).toBe(20);

    const expiredBooking = await prisma.booking.findUnique({
      where: { id: bookRes.body.booking.id },
    });
    expect(expiredBooking?.status).toBe('EXPIRED');

    // Paying for an expired reservation must fail
    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookingId: bookRes.body.booking.id, paymentMethod: 'UPI_QR' });
    expect(orderRes.status).toBe(400);
  });
});
