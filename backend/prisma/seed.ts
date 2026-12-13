import dotenv from 'dotenv';
dotenv.config();

import bcrypt from 'bcrypt';
import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

function daysFromNow(days: number, hour = 19): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME || 'System Administrator';

  if (!adminEmail || !adminPassword) {
    throw new Error(
      'ADMIN_EMAIL and ADMIN_PASSWORD must be defined in backend/.env before seeding.',
    );
  }

  const hashedPassword = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      password: hashedPassword,
      role: Role.ADMIN,
    },
    create: {
      name: adminName,
      email: adminEmail,
      password: hashedPassword,
      role: Role.ADMIN,
    },
  });

  console.log(`Seeded admin account: ${admin.email}`);

  const demoEvents = [
    {
      eventCode: 'EVT-TECH-2026',
      name: 'FutureStack AI & Cloud Summit',
      venue: 'Moscone West Convention Center, San Francisco',
      category: 'Technology',
      description:
        'A two-day engineering summit exploring distributed systems, generative AI infrastructure, and next-generation developer tooling with hands-on workshops.',
      imageUrl: '/images/event-tech.svg',
      dateTime: daysFromNow(14, 9),
      ticketPrice: 149.0,
      totalSeats: 250,
    },
    {
      eventCode: 'EVT-MUS-2026',
      name: 'Midnight Symphony & Electronic Live',
      venue: 'Walt Disney Concert Hall, Los Angeles',
      category: 'Music',
      description:
        'A breathtaking fusion of a 40-piece philharmonic orchestra and live analog synth compositions under immersive projection mapping.',
      imageUrl: '/images/event-music.svg',
      dateTime: daysFromNow(9, 20),
      ticketPrice: 89.5,
      totalSeats: 180,
    },
    {
      eventCode: 'EVT-ART-2026',
      name: 'Luminance Contemporary Design Expo',
      venue: 'Brooklyn Navy Yard Gallery, New York',
      category: 'Arts',
      description:
        'Curated interactive light installations, kinetic sculptures, and keynote panels from leading industrial and digital designers.',
      imageUrl: '/images/event-arts.svg',
      dateTime: daysFromNow(21, 11),
      ticketPrice: 45.0,
      totalSeats: 120,
    },
    {
      eventCode: 'EVT-SPT-2026',
      name: 'Metro Grand Prix Night Track Classic',
      venue: 'Harborfront Stadium, Chicago',
      category: 'Sports',
      description:
        'Floodlit championship track finals featuring elite international sprinters, relays, and live stadium fan experiences.',
      imageUrl: '/images/event-sports.svg',
      dateTime: daysFromNow(30, 18),
      ticketPrice: 65.0,
      totalSeats: 400,
    },
    {
      eventCode: 'EVT-WRK-2026',
      name: 'Product Craft & Architecture Intensive',
      venue: 'Civic Innovation Loft, Austin',
      category: 'Workshop',
      description:
        'Small-group practical workshop covering resilient API design, test-driven development workflows, and design systems at scale.',
      imageUrl: '/images/event-workshop.svg',
      dateTime: daysFromNow(6, 10),
      ticketPrice: 110.0,
      totalSeats: 60,
    },
    {
      eventCode: 'EVT-FOOD-2026',
      name: 'Artisan Culinary & Acoustic Patio Night',
      venue: 'Botanical Pavilion, Seattle',
      category: 'Food & Drink',
      description:
        'An evening tasting showcase with regional chefs, botanical mixology, and acoustic jazz sets in the glasshouse courtyard.',
      imageUrl: '/images/event-food.svg',
      dateTime: daysFromNow(18, 19),
      ticketPrice: 75.0,
      totalSeats: 95,
    },
  ];

  for (const ev of demoEvents) {
    await prisma.event.upsert({
      where: { eventCode: ev.eventCode },
      update: {},
      create: {
        ...ev,
        availableSeats: ev.totalSeats,
      },
    });
  }

  console.log(`Seeded ${demoEvents.length} upcoming events.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
