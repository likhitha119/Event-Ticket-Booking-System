import crypto from 'node:crypto';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { BookingStatus, PaymentStatus, TicketStatus } from '@prisma/client';
import prisma from '../utils/prisma';
import { AppError } from '../utils/errors';

function formatInr(amount: number): string {
  return `INR ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTime(date: Date): string {
  return date.toLocaleString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const CATEGORY_COLORS: Record<string, string> = {
  music: '#7c3aed',
  technology: '#4f46e5',
  sports: '#059669',
  theatre: '#be123c',
  comedy: '#d97706',
  workshop: '#0284c7',
  cultural: '#db2777',
  college: '#2563eb',
  business: '#1e293b',
  'dance & entertainment': '#9333ea',
};

export async function generateBookingTicketPdf(
  userId: string,
  bookingId: string,
  isAdmin = false,
): Promise<{ buffer: Buffer; filename: string }> {
  let booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      event: true,
      user: { select: { id: true, name: true, email: true } },
      payments: { orderBy: { createdAt: 'desc' } },
      issuedTickets: { orderBy: { unitIndex: 'asc' } },
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.userId !== userId && !isAdmin) {
    throw new AppError('You are not authorized to download this ticket', 403);
  }

  if (booking.status !== BookingStatus.CONFIRMED) {
    throw new AppError(
      'Tickets are only available for confirmed bookings with verified payments',
      400,
    );
  }

  // Ensure unit tickets exist if booking was confirmed
  if (booking.issuedTickets.length === 0) {
    const bookingShort = booking.id.slice(-5).toUpperCase();
    for (let i = 1; i <= booking.tickets; i++) {
      const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
      await prisma.ticket.create({
        data: {
          bookingId: booking.id,
          ticketNumber: `TKT-${bookingShort}-${i}-${suffix}`,
          verificationToken: `STG-${crypto.randomBytes(16).toString('hex')}`,
          unitIndex: i,
          status: TicketStatus.VALID,
        },
      });
    }

    booking = await prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: {
        event: true,
        user: { select: { id: true, name: true, email: true } },
        payments: { orderBy: { createdAt: 'desc' } },
        issuedTickets: { orderBy: { unitIndex: 'asc' } },
      },
    });
  }

  const successPayment = booking.payments.find((p) => p.paymentStatus === PaymentStatus.SUCCESS);
  const paymentStatusLabel = successPayment ? successPayment.paymentStatus : 'SUCCESS';
  const accentColor =
    CATEGORY_COLORS[booking.event.category.toLowerCase()] || '#4f46e5';

  // Pre-render QR code PNG buffers for every ticket unit (contains only secure verificationToken)
  const qrBuffers = await Promise.all(
    booking.issuedTickets.map((t) =>
      QRCode.toBuffer(t.verificationToken, {
        type: 'png',
        width: 170,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      }),
    ),
  );

  const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 40,
      info: {
        Title: `StagePulse Ticket - ${booking!.event.name}`,
        Author: 'StagePulse Event Ticket Booking System',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    booking!.issuedTickets.forEach((ticket, idx) => {
      if (idx > 0) {
        doc.addPage();
      }

      const pageWidth = doc.page.width - 80; // 595.28 - 80 = 515.28
      const startX = 40;
      const startY = 40;

      // Outer ticket card border
      doc
        .roundedRect(startX, startY, pageWidth, 740, 14)
        .lineWidth(1.5)
        .strokeColor('#cbd5e1')
        .stroke();

      // Top branded banner
      doc.save();
      doc.roundedRect(startX, startY, pageWidth, 108, 14).clip();
      doc.rect(startX, startY, pageWidth, 108).fill('#0f172a');
      doc.rect(startX, startY + 100, pageWidth, 8).fill(accentColor);
      doc.restore();

      // App Logo Badge + Name
      doc.roundedRect(startX + 24, startY + 24, 38, 38, 9).fill(accentColor);
      doc
        .fillColor('#ffffff')
        .font('Helvetica-Bold')
        .fontSize(18)
        .text('S', startX + 24, startY + 34, { width: 38, align: 'center' });

      doc
        .fillColor('#ffffff')
        .font('Helvetica-Bold')
        .fontSize(20)
        .text('StagePulse', startX + 74, startY + 25);
      doc
        .fillColor('#cbd5e1')
        .font('Helvetica')
        .fontSize(10)
        .text('OFFICIAL E-TICKET & PASS', startX + 74, startY + 49);

      // Confirmation & Unit Pill on right
      doc
        .roundedRect(startX + pageWidth - 165, startY + 26, 140, 26, 13)
        .fill('#10b981');
      doc
        .fillColor('#ffffff')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('CONFIRMED', startX + pageWidth - 165, startY + 34, {
          width: 140,
          align: 'center',
        });

      doc
        .fillColor('#e2e8f0')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(
          `Ticket ${ticket.unitIndex} of ${booking!.tickets}`,
          startX + pageWidth - 165,
          startY + 62,
          { width: 140, align: 'center' },
        );

      // Event Category & Title
      let cursorY = startY + 130;
      doc
        .roundedRect(startX + 24, cursorY, 130, 22, 11)
        .fill('#eef2ff');
      doc
        .fillColor('#4338ca')
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(booking!.event.category.toUpperCase(), startX + 24, cursorY + 6, {
          width: 130,
          align: 'center',
        });

      doc
        .fillColor('#64748b')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(`Event Code: ${booking!.event.eventCode}`, startX + 168, cursorY + 6);

      cursorY += 36;
      doc
        .fillColor('#0f172a')
        .font('Helvetica-Bold')
        .fontSize(22)
        .text(booking!.event.name, startX + 24, cursorY, { width: pageWidth - 48 });

      cursorY = doc.y + 16;

      // Event Date & Venue Info Box
      doc
        .roundedRect(startX + 24, cursorY, pageWidth - 48, 86, 10)
        .fill('#f8fafc')
        .strokeColor('#e2e8f0')
        .lineWidth(1)
        .stroke();

      doc
        .fillColor('#64748b')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text('DATE & TIME', startX + 40, cursorY + 14);
      doc
        .fillColor('#0f172a')
        .font('Helvetica-Bold')
        .fontSize(11.5)
        .text(formatDateTime(booking!.event.dateTime), startX + 40, cursorY + 28, {
          width: 210,
        });

      doc
        .fillColor('#64748b')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text('VENUE & CITY', startX + 275, cursorY + 14);
      doc
        .fillColor('#0f172a')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(`${booking!.event.venue}, ${booking!.event.city}`, startX + 275, cursorY + 28, {
          width: pageWidth - 315,
        });

      cursorY += 108;

      // Customer & Booking Summary Grid
      const leftColX = startX + 24;
      const rightColX = startX + 275;

      const drawField = (label: string, value: string, x: number, y: number, w = 215) => {
        doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(8.5).text(label, x, y);
        doc.fillColor('#0f172a').font('Helvetica').fontSize(11).text(value, x, y + 13, { width: w });
      };

      drawField('ATTENDEE / CUSTOMER', booking!.user.name, leftColX, cursorY);
      drawField('CUSTOMER EMAIL', booking!.user.email, rightColX, cursorY);

      cursorY += 44;
      drawField('BOOKING ID', booking!.id, leftColX, cursorY);
      drawField('TICKET NUMBER', ticket.ticketNumber, rightColX, cursorY);

      cursorY += 44;
      drawField('BOOKING DATE', formatDateTime(booking!.bookedAt), leftColX, cursorY);
      drawField('NUMBER OF TICKETS', `${booking!.tickets} (Unit ${ticket.unitIndex})`, rightColX, cursorY);

      cursorY += 44;
      drawField('PRICE PER TICKET', formatInr(booking!.event.ticketPrice), leftColX, cursorY);
      drawField('TOTAL AMOUNT PAID', formatInr(booking!.totalPrice), rightColX, cursorY);

      cursorY += 44;
      drawField('PAYMENT STATUS', paymentStatusLabel, leftColX, cursorY);
      drawField('CONFIRMATION STATUS', booking!.status, rightColX, cursorY);

      cursorY += 54;

      // Dashed tear line
      doc
        .moveTo(startX + 20, cursorY)
        .lineTo(startX + pageWidth - 20, cursorY)
        .dash(5, { space: 5 })
        .strokeColor('#cbd5e1')
        .stroke()
        .undash();

      cursorY += 20;

      // QR Verification Box
      doc
        .roundedRect(startX + 24, cursorY, pageWidth - 48, 152, 10)
        .fill('#f8fafc')
        .strokeColor('#e2e8f0')
        .stroke();

      doc.image(qrBuffers[idx], startX + 42, cursorY + 16, { width: 118, height: 118 });

      doc
        .fillColor('#0f172a')
        .font('Helvetica-Bold')
        .fontSize(13)
        .text('Scan QR Code at Venue Gate', startX + 180, cursorY + 26);

      doc
        .fillColor('#475569')
        .font('Helvetica')
        .fontSize(10)
        .text(
          'Present this digital or printed A4 ticket at the entry checkpoint. Each QR code carries a unique verification identifier validated against our live booking registry.',
          startX + 180,
          cursorY + 48,
          { width: pageWidth - 220 },
        );

      doc
        .fillColor('#4338ca')
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(`Verification ID: ${ticket.verificationToken}`, startX + 180, cursorY + 106, {
          width: pageWidth - 220,
        });
    });

    doc.end();
  });

  return {
    buffer: pdfBuffer,
    filename: `StagePulse-Ticket-${booking.id.slice(-8).toUpperCase()}.pdf`,
  };
}

export async function verifyTicketCode(rawInput: string, isAdmin = false) {
  const cleaned = rawInput.trim().replace(/^stagepulse:ticket:/i, '');

  const ticket = await prisma.ticket.findFirst({
    where: {
      OR: [
        { verificationToken: cleaned },
        { ticketNumber: cleaned },
        { id: cleaned },
      ],
    },
    include: {
      booking: {
        include: {
          event: true,
          user: { select: { name: true } },
        },
      },
    },
  });

  if (!ticket) {
    return {
      found: false as const,
      valid: false,
      status: 'NOT_FOUND',
      reason: 'Ticket does not exist',
    };
  }

  const booking = ticket.booking;
  const isCancelled =
    ticket.status === TicketStatus.CANCELLED || booking.status === BookingStatus.CANCELLED;
  const isConfirmed = booking.status === BookingStatus.CONFIRMED;
  const valid = !isCancelled && isConfirmed && ticket.status === TicketStatus.VALID;

  let status: string = ticket.status;
  let reason = 'Valid confirmed ticket';
  if (isCancelled) {
    status = 'CANCELLED';
    reason = 'This ticket has been cancelled and is no longer valid';
  } else if (!isConfirmed) {
    status = booking.status;
    reason = `Booking status is ${booking.status}`;
  } else if (ticket.status === TicketStatus.USED) {
    status = 'USED';
    reason = 'This ticket has already been checked in at the venue gate';
  }

  return {
    found: true as const,
    valid,
    status,
    reason,
    bookingStatus: booking.status,
    ticket: {
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      unitIndex: ticket.unitIndex,
      totalTickets: booking.tickets,
      status: status,
      ...(isAdmin ? { customerName: booking.user.name } : {}),
    },
    event: {
      id: booking.event.id,
      eventCode: booking.event.eventCode,
      name: booking.event.name,
      category: booking.event.category,
      venue: booking.event.venue,
      city: booking.event.city,
      dateTime: booking.event.dateTime,
    },
  };
}

export async function checkInTicketCode(rawInput: string) {
  const cleaned = rawInput.trim().replace(/^stagepulse:ticket:/i, '');

  const ticket = await prisma.ticket.findFirst({
    where: {
      OR: [
        { verificationToken: cleaned },
        { ticketNumber: cleaned },
        { id: cleaned },
      ],
    },
    include: {
      booking: {
        include: {
          event: true,
          user: { select: { name: true } },
        },
      },
    },
  });

  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }

  if (ticket.status === TicketStatus.CANCELLED || ticket.booking.status === BookingStatus.CANCELLED) {
    throw new AppError('Cancelled ticket cannot be checked in', 400);
  }

  if (ticket.booking.status !== BookingStatus.CONFIRMED) {
    throw new AppError(`Cannot check in ticket with booking status ${ticket.booking.status}`, 400);
  }

  const updated = await prisma.ticket.updateMany({
    where: {
      id: ticket.id,
      status: TicketStatus.VALID,
    },
    data: {
      status: TicketStatus.USED,
    },
  });

  if (updated.count === 0) {
    throw new AppError('Ticket has already been checked in', 409);
  }

  return {
    checkedIn: true,
    status: 'USED',
    ticketNumber: ticket.ticketNumber,
    customerName: ticket.booking.user.name,
    eventName: ticket.booking.event.name,
  };
}
