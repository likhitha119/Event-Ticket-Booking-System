import dotenv from 'dotenv';
dotenv.config();

import app from './app';
import prisma from './utils/prisma';
import { releaseExpiredReservations } from './services/bookingService';

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await prisma.$connect();
    await releaseExpiredReservations();

    const expiryInterval = setInterval(() => {
      releaseExpiredReservations().catch((err) => {
        console.error('Reservation expiry sweep failed:', err);
      });
    }, 60_000);
    expiryInterval.unref();

    const server = app.listen(PORT, () => {
      console.log(`Event Ticket Booking API running on http://localhost:${PORT}`);
    });

    const shutdown = async () => {
      clearInterval(expiryInterval);
      server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error('Failed to start server:', error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

startServer();
