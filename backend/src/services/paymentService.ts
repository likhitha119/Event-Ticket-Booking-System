import crypto from 'node:crypto';
import { BookingStatus, PaymentStatus, TicketStatus } from '@prisma/client';
import prisma from '../utils/prisma';
import { AppError } from '../utils/errors';
import { releaseExpiredReservations, withSqliteRetry } from './bookingService';
import { CreatePaymentOrderInput, VerifyPaymentInput } from '../validators/paymentValidator';

export function getPaymentMode(): 'MOCK_SANDBOX' | 'RAZORPAY' {
  return process.env.PAYMENT_MODE === 'RAZORPAY' ? 'RAZORPAY' : 'MOCK_SANDBOX';
}

function getPaymentSecret(): string {
  return (
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.PAYMENT_SECRET ||
    'stagepulse-mock-hmac-secret-2026'
  );
}

export function computePaymentSignature(orderId: string, transactionReference: string): string {
  return crypto
    .createHmac('sha256', getPaymentSecret())
    .update(`${orderId}|${transactionReference}`)
    .digest('hex');
}

export function verifyHmacSignature(
  orderId: string,
  transactionReference: string,
  providedSignature: string,
): boolean {
  const expected = computePaymentSignature(orderId, transactionReference);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(providedSignature, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function buildUpiUri(amount: number, orderId: string, bookingId: string): string {
  const params = new URLSearchParams({
    pa: 'stagepulse@upi',
    pn: 'StagePulse Events',
    am: amount.toFixed(2),
    cu: 'INR',
    tr: orderId,
    tn: `Booking ${bookingId.slice(-6).toUpperCase()}`,
  });
  return `upi://pay?${params.toString()}`;
}

export async function createPaymentOrder(userId: string, input: CreatePaymentOrderInput) {
  await releaseExpiredReservations();

  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
    include: {
      event: true,
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.userId !== userId) {
    throw new AppError('You are not authorized to pay for this booking', 403);
  }

  if (booking.status === BookingStatus.CONFIRMED) {
    throw new AppError('This booking is already confirmed and paid', 409);
  }

  if (booking.status === BookingStatus.CANCELLED) {
    throw new AppError('Cancelled bookings cannot be paid', 400);
  }

  if (booking.status === BookingStatus.EXPIRED || (booking.expiresAt && booking.expiresAt <= new Date())) {
    throw new AppError('Reservation has expired. Please select seats again.', 400);
  }

  if (booking.event.dateTime <= new Date()) {
    throw new AppError('Cannot pay for an event that has already started', 400);
  }

  if (input.paymentMethod === 'UPI_ID' && !input.upiId) {
    throw new AppError('UPI ID is required for UPI ID payment method', 400);
  }

  const mode = getPaymentMode();
  let orderId = `order_mock_${crypto.randomBytes(8).toString('hex')}`;
  let razorpayKeyId: string | undefined;

  if (mode === 'RAZORPAY') {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw new AppError('Razorpay API credentials are not configured on the server', 500);
    }
    const authToken = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(booking.totalPrice * 100),
        currency: 'INR',
        receipt: booking.id,
        notes: {
          bookingId: booking.id,
          eventId: booking.eventId,
        },
      }),
    });
    if (!rzpRes.ok) {
      throw new AppError('Unable to create Razorpay payment order', 502);
    }
    const rzpData = (await rzpRes.json()) as { id: string };
    orderId = rzpData.id;
    razorpayKeyId = keyId;
  }

  const payment = await prisma.payment.create({
    data: {
      bookingId: booking.id,
      amount: booking.totalPrice,
      currency: 'INR',
      paymentMethod: input.paymentMethod,
      provider: mode,
      orderId,
      upiId: input.upiId || null,
      paymentStatus: PaymentStatus.PENDING,
    },
  });

  return {
    mode,
    ...(razorpayKeyId ? { keyId: razorpayKeyId } : {}),
    payment,
    booking,
    upiUri: buildUpiUri(booking.totalPrice, orderId, booking.id),
  };
}

export async function simulateSandboxCallback(
  userId: string,
  paymentId: string,
  outcome: 'SUCCESS' | 'FAILED',
) {
  if (getPaymentMode() === 'RAZORPAY') {
    throw new AppError('Sandbox simulation is disabled in live Razorpay mode', 403);
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { booking: true },
  });

  if (!payment) {
    throw new AppError('Payment order not found', 404);
  }

  if (payment.booking.userId !== userId) {
    throw new AppError('You are not authorized to access this payment', 403);
  }

  const transactionReference = `UTR${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  const signature = computePaymentSignature(payment.orderId, transactionReference);

  return {
    paymentId: payment.id,
    orderId: payment.orderId,
    transactionReference,
    signature,
    outcome,
  };
}

export async function verifyPayment(userId: string, input: VerifyPaymentInput) {
  await releaseExpiredReservations();

  if (!verifyHmacSignature(input.orderId, input.transactionReference, input.signature)) {
    throw new AppError('Invalid payment signature', 400);
  }

  return withSqliteRetry(() =>
    prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: input.paymentId },
        include: {
          booking: {
            include: {
              event: true,
              issuedTickets: true,
            },
          },
        },
      });

      if (!payment) {
        throw new AppError('Payment record not found', 404);
      }

      if (payment.booking.userId !== userId) {
        throw new AppError('You are not authorized to verify this payment', 403);
      }

      if (payment.orderId !== input.orderId) {
        throw new AppError('Order ID does not match payment record', 400);
      }

      if (
        payment.paymentStatus === PaymentStatus.SUCCESS ||
        payment.booking.status === BookingStatus.CONFIRMED
      ) {
        throw new AppError('Payment already verified for this booking', 409);
      }

      if (
        payment.booking.status === BookingStatus.EXPIRED ||
        (payment.booking.expiresAt && payment.booking.expiresAt <= new Date())
      ) {
        throw new AppError('Reservation has expired before payment verification', 400);
      }

      if (payment.booking.status === BookingStatus.CANCELLED) {
        throw new AppError('Booking has been cancelled', 400);
      }

      if (input.outcome === 'FAILED') {
        const failedPayment = await tx.payment.update({
          where: { id: payment.id },
          data: {
            paymentStatus: PaymentStatus.FAILED,
            transactionReference: input.transactionReference,
            failureReason: 'UPI payment declined in sandbox',
          },
        });

        const booking = await tx.booking.findUniqueOrThrow({
          where: { id: payment.bookingId },
          include: {
            event: true,
            payments: { orderBy: { createdAt: 'desc' } },
            issuedTickets: { orderBy: { unitIndex: 'asc' } },
          },
        });

        return {
          verified: false as const,
          payment: failedPayment,
          booking,
        };
      }

      const confirmedUpdate = await tx.booking.updateMany({
        where: {
          id: payment.bookingId,
          status: BookingStatus.PENDING,
        },
        data: {
          status: BookingStatus.CONFIRMED,
          confirmedAt: new Date(),
        },
      });

      if (confirmedUpdate.count === 0) {
        throw new AppError('Payment already verified for this booking', 409);
      }

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          paymentStatus: PaymentStatus.SUCCESS,
          transactionReference: input.transactionReference,
          failureReason: null,
        },
      });

      // Prevent duplicate ticket generation inside the same transaction
      if (payment.booking.issuedTickets.length === 0) {
        const bookingShort = payment.bookingId.slice(-5).toUpperCase();
        for (let i = 1; i <= payment.booking.tickets; i++) {
          const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
          await tx.ticket.create({
            data: {
              bookingId: payment.bookingId,
              ticketNumber: `TKT-${bookingShort}-${i}-${suffix}`,
              verificationToken: `STG-${crypto.randomBytes(16).toString('hex')}`,
              unitIndex: i,
              status: TicketStatus.VALID,
            },
          });
        }
      }

      const booking = await tx.booking.findUniqueOrThrow({
        where: { id: payment.bookingId },
        include: {
          event: true,
          user: { select: { id: true, name: true, email: true } },
          payments: { orderBy: { createdAt: 'desc' } },
          issuedTickets: { orderBy: { unitIndex: 'asc' } },
        },
      });

      return {
        verified: true as const,
        payment: updatedPayment,
        booking,
      };
    }),
  );
}

export async function getPaymentStatus(userId: string, paymentId: string, isAdmin = false) {
  await releaseExpiredReservations();

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      booking: {
        include: {
          event: true,
        },
      },
    },
  });

  if (!payment) {
    throw new AppError('Payment not found', 404);
  }

  if (payment.booking.userId !== userId && !isAdmin) {
    throw new AppError('You are not authorized to view this payment', 403);
  }

  return payment;
}
