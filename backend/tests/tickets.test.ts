import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { PrismaClient, Role } from '@prisma/client';
import app from '../src/app';

const prisma = new PrismaClient();

describe('PDF Ticket Generation & QR Verification APIs', () => {
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;
  let confirmedBookingId: string;
  let pendingBookingId: string;
  let verificationToken: string;
  let ticketNumber: string;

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
        email: 'admin@tickettest.local',
        password: adminPassword,
        role: Role.ADMIN,
      },
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@tickettest.local',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.body.token;

    const u1 = await request(app).post('/api/auth/register').send({
      name: 'Aarav Patel',
      email: 'aarav@tickettest.local',
      password: 'Password123!',
    });
    userToken = u1.body.token;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'Sneha Nair',
      email: 'sneha@tickettest.local',
      password: 'Password123!',
    });
    otherUserToken = u2.body.token;

    const evtRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-TKT-01',
        name: 'Mumbai Symphony Live',
        venue: 'Jio World Amphitheatre',
        city: 'Mumbai',
        category: 'Music',
        dateTime: futureDate(12),
        ticketPrice: 1200,
        totalSeats: 100,
      });
    const eventId = evtRes.body.event.id;

    // Create a pending reservation
    const pendingRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    pendingBookingId = pendingRes.body.booking.id;

    // Create a confirmed booking with 2 tickets via UPI payment flow
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    confirmedBookingId = bookRes.body.booking.id;

    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookingId: confirmedBookingId, paymentMethod: 'UPI_QR' });

    const cbRes = await request(app)
      .post('/api/payments/sandbox-callback')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ paymentId: orderRes.body.payment.id, outcome: 'SUCCESS' });

    const verifyRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${userToken}`)
      .send(cbRes.body);

    verificationToken = verifyRes.body.booking.issuedTickets[0].verificationToken;
    ticketNumber = verifyRes.body.booking.issuedTickets[0].ticketNumber;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('generates a valid multi-page PDF ticket for a confirmed booking owner', async () => {
    const res = await request(app)
      .get(`/api/bookings/${confirmedBookingId}/ticket`)
      .set('Authorization', `Bearer ${userToken}`)
      .buffer(true)
      .parse((resStream, cb) => {
        const chunks: Buffer[] = [];
        resStream.on('data', (chunk: Buffer) => chunks.push(chunk));
        resStream.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['content-disposition']).toContain('attachment');
    const pdfHeader = (res.body as Buffer).subarray(0, 5).toString('ascii');
    expect(pdfHeader).toBe('%PDF-');
    expect((res.body as Buffer).length).toBeGreaterThan(2000);
  });

  it('denies PDF ticket download to another user (403 Forbidden)', async () => {
    const res = await request(app)
      .get(`/api/bookings/${confirmedBookingId}/ticket`)
      .set('Authorization', `Bearer ${otherUserToken}`);

    expect(res.status).toBe(403);
  });

  it('rejects PDF ticket download for pending or cancelled bookings', async () => {
    const pendingRes = await request(app)
      .get(`/api/bookings/${pendingBookingId}/ticket`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(pendingRes.status).toBe(400);

    await request(app)
      .post(`/api/bookings/${confirmedBookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    const cancelledRes = await request(app)
      .get(`/api/bookings/${confirmedBookingId}/ticket`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelledRes.status).toBe(400);
  });

  it('verifies a valid ticket QR identifier without exposing private customer info publicly', async () => {
    const publicVerify = await request(app).get(`/api/tickets/verify/${verificationToken}`);
    expect(publicVerify.status).toBe(200);
    expect(publicVerify.body.valid).toBe(true);
    expect(publicVerify.body.status).toBe('VALID');
    expect(publicVerify.body.event.name).toBe('Mumbai Symphony Live');
    expect(publicVerify.body.ticket.ticketNumber).toBe(ticketNumber);
    // Must not leak customer email or private payment fields publicly
    expect(JSON.stringify(publicVerify.body)).not.toContain('aarav@tickettest.local');

    // Admin verification also works (e.g., by ticketNumber too)
    const adminVerify = await request(app)
      .get(`/api/tickets/verify/${ticketNumber}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminVerify.status).toBe(200);
    expect(adminVerify.body.valid).toBe(true);
  });

  it('returns invalid status for non-existent or cancelled tickets', async () => {
    const missing = await request(app).get('/api/tickets/verify/STG-NONEXISTENT-999');
    expect(missing.status).toBe(404);
    expect(missing.body.valid).toBe(false);

    await request(app)
      .post(`/api/bookings/${confirmedBookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    const cancelledVerify = await request(app).get(`/api/tickets/verify/${verificationToken}`);
    expect(cancelledVerify.status).toBe(200);
    expect(cancelledVerify.body.valid).toBe(false);
    expect(cancelledVerify.body.status).toBe('CANCELLED');
  });

  it('allows admin to check in a valid ticket once and blocks non-admins or reuse', async () => {
    const userDenied = await request(app)
      .post(`/api/tickets/verify/${verificationToken}/check-in`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(userDenied.status).toBe(403);

    const checkInRes = await request(app)
      .post(`/api/tickets/verify/${verificationToken}/check-in`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(checkInRes.status).toBe(200);
    expect(checkInRes.body.status).toBe('USED');

    const reuseRes = await request(app)
      .post(`/api/tickets/verify/${verificationToken}/check-in`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reuseRes.status).toBe(409);

    const verifyAfterUse = await request(app).get(`/api/tickets/verify/${verificationToken}`);
    expect(verifyAfterUse.status).toBe(200);
    expect(verifyAfterUse.body.valid).toBe(false);
    expect(verifyAfterUse.body.status).toBe('USED');
  });

  it('returns database connectivity status on GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      database: 'connected',
    });
  });
});
