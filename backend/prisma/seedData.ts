import { EventStatus, PrismaClient } from '@prisma/client';

function daysFromNow(days: number, hour = 19): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

export interface SeedEventDefinition {
  eventCode: string;
  name: string;
  venue: string;
  city: string;
  category: string;
  description: string;
  imageUrl: string;
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  status: EventStatus;
}

export function getSampleEvents(): SeedEventDefinition[] {
  return [
    // Music concerts (3)
    {
      eventCode: 'EVT-MUS-2026',
      name: 'Midnight Symphony & Electronic Live',
      venue: 'Jio World Convention Amphitheatre, BKC',
      city: 'Mumbai',
      category: 'Music',
      description:
        'A breathtaking fusion of a 40-piece philharmonic orchestra and live analog synth compositions under immersive projection mapping.',
      imageUrl: '/images/event-music.svg',
      dateTime: daysFromNow(9, 20),
      ticketPrice: 1499,
      totalSeats: 240,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-MUS-IND-02',
      name: 'Indie Monsoon Acoustic Tour',
      venue: 'Phoenix Marketcity Courtyard',
      city: 'Bengaluru',
      category: 'Music',
      description:
        'An open-air twilight concert featuring India’s leading indie folk-rock bands and unplugged vocal sessions.',
      imageUrl: '/images/event-music.svg',
      dateTime: daysFromNow(16, 19),
      ticketPrice: 899,
      totalSeats: 180,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-MUS-SUFI-03',
      name: 'Sufi Echoes & Classical Fusion Night',
      venue: 'Siri Fort Auditorium',
      city: 'Delhi',
      category: 'Music',
      description:
        'Soulful qawwali ensembles paired with Hindustani classical percussionists in an intimate acoustic hall.',
      imageUrl: '/images/event-music.svg',
      dateTime: daysFromNow(24, 19),
      ticketPrice: 1199,
      totalSeats: 220,
      status: EventStatus.ACTIVE,
    },

    // Technology conferences (3)
    {
      eventCode: 'EVT-TECH-2026',
      name: 'FutureStack AI & Cloud Summit',
      venue: 'Bangalore International Exhibition Centre',
      city: 'Bengaluru',
      category: 'Technology',
      description:
        'A premier engineering summit exploring distributed systems, generative AI infrastructure, and cloud-native observability.',
      imageUrl: '/images/event-tech.svg',
      dateTime: daysFromNow(14, 9),
      ticketPrice: 2499,
      totalSeats: 300,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-TECH-DEV-02',
      name: 'React & Full-Stack Systems Conf',
      venue: 'HITEX Exhibition Center',
      city: 'Hyderabad',
      category: 'Technology',
      description:
        'Deep-dive technical tracks covering TypeScript architecture, edge rendering, and high-throughput database patterns.',
      imageUrl: '/images/event-tech.svg',
      dateTime: daysFromNow(20, 10),
      ticketPrice: 1799,
      totalSeats: 250,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-TECH-SEC-03',
      name: 'CyberShield & Zero-Trust Forum',
      venue: 'JW Marriott Convention Hall',
      city: 'Pune',
      category: 'Technology',
      description:
        'Hands-on threat modeling labs, AppSec war games, and keynote briefings from principal security architects.',
      imageUrl: '/images/event-tech.svg',
      dateTime: daysFromNow(28, 9),
      ticketPrice: 2199,
      totalSeats: 160,
      status: EventStatus.ACTIVE,
    },

    // Sports events (3)
    {
      eventCode: 'EVT-SPT-2026',
      name: 'Metro Grand Prix Night Track Classic',
      venue: 'Jawaharlal Nehru Stadium',
      city: 'Delhi',
      category: 'Sports',
      description:
        'Floodlit championship track finals featuring elite national and international sprinters, relays, and fan zones.',
      imageUrl: '/images/event-sports.svg',
      dateTime: daysFromNow(30, 18),
      ticketPrice: 799,
      totalSeats: 450,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-SPT-CRK-02',
      name: 'Premier T20 Floodlight Clash',
      venue: 'M. Chinnaswamy Stadium',
      city: 'Bengaluru',
      category: 'Sports',
      description:
        'High-voltage evening T20 exhibition match with live stadium entertainment and club hospitality.',
      imageUrl: '/images/event-sports.svg',
      dateTime: daysFromNow(12, 19),
      ticketPrice: 1299,
      totalSeats: 500,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-SPT-BAD-03',
      name: 'All-India Masters Badminton Open',
      venue: 'Gachibowli Indoor Arena',
      city: 'Hyderabad',
      category: 'Sports',
      description:
        'Quarter-finals and championship badminton clashes showcasing top-ranked singles and doubles contenders.',
      imageUrl: '/images/event-sports.svg',
      dateTime: daysFromNow(22, 16),
      ticketPrice: 599,
      totalSeats: 300,
      status: EventStatus.ACTIVE,
    },

    // Theatre performances (3)
    {
      eventCode: 'EVT-THR-01',
      name: 'The Glass Clockmaker — Stage Drama',
      venue: 'Prithvi Theatre, Juhu',
      city: 'Mumbai',
      category: 'Theatre',
      description:
        'Critically acclaimed contemporary play blending live chamber music with evocative stagecraft.',
      imageUrl: '/images/event-theatre.svg',
      dateTime: daysFromNow(7, 19),
      ticketPrice: 650,
      totalSeats: 140,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-THR-02',
      name: 'Letters from Old Calcutta',
      venue: 'Academy of Fine Arts',
      city: 'Kolkata',
      category: 'Theatre',
      description:
        'A gripping historical ensemble drama tracing intertwined families across a century of transformation.',
      imageUrl: '/images/event-theatre.svg',
      dateTime: daysFromNow(15, 18),
      ticketPrice: 550,
      totalSeats: 160,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-THR-03',
      name: 'Shakespeare Under the Banyan',
      venue: 'Ranga Shankara Auditorium',
      city: 'Bengaluru',
      category: 'Theatre',
      description:
        'A spirited modern adaptation of Twelfth Night performed in an intimate three-quarter thrust theatre.',
      imageUrl: '/images/event-theatre.svg',
      dateTime: daysFromNow(19, 19),
      ticketPrice: 600,
      totalSeats: 120,
      status: EventStatus.ACTIVE,
    },

    // Comedy shows (3)
    {
      eventCode: 'EVT-COM-01',
      name: 'Late Night Stand-Up All Stars',
      venue: 'Habitat Comedy Studio, Khar',
      city: 'Mumbai',
      category: 'Comedy',
      description:
        'Six touring comedians deliver ninety minutes of razor-sharp observational humor and crowd work.',
      imageUrl: '/images/event-comedy.svg',
      dateTime: daysFromNow(5, 21),
      ticketPrice: 499,
      totalSeats: 120,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-COM-02',
      name: 'Improv Chaos & Crowd Work Special',
      venue: 'The Laugh Store, CyberHub',
      city: 'Delhi',
      category: 'Comedy',
      description:
        'Unscripted improv comedy games driven entirely by live audience prompts and quick-witted comics.',
      imageUrl: '/images/event-comedy.svg',
      dateTime: daysFromNow(11, 20),
      ticketPrice: 599,
      totalSeats: 150,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-COM-03',
      name: 'Filter Coffee & Punchlines',
      venue: 'Medai — The Stage, Alwarpet',
      city: 'Chennai',
      category: 'Comedy',
      description:
        'Bilingual stand-up showcase celebrating everyday quirks, tech culture, and South Indian nostalgia.',
      imageUrl: '/images/event-comedy.svg',
      dateTime: daysFromNow(17, 20),
      ticketPrice: 449,
      totalSeats: 110,
      status: EventStatus.ACTIVE,
    },

    // Workshops (3)
    {
      eventCode: 'EVT-WRK-2026',
      name: 'Product Craft & Architecture Intensive',
      venue: '91springboard Innovation Loft, Indiranagar',
      city: 'Bengaluru',
      category: 'Workshop',
      description:
        'Small-group practical workshop covering resilient API design, test-driven development workflows, and design systems.',
      imageUrl: '/images/event-workshop.svg',
      dateTime: daysFromNow(6, 10),
      ticketPrice: 1299,
      totalSeats: 60,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-WRK-POT-02',
      name: 'Wheel-Thrown Ceramics & Glazing Lab',
      venue: 'Studio Terracotta, Koregaon Park',
      city: 'Pune',
      category: 'Workshop',
      description:
        'Guided three-hour pottery studio session including clay prep, wheel throwing, and kiln firing for your piece.',
      imageUrl: '/images/event-workshop.svg',
      dateTime: daysFromNow(13, 11),
      ticketPrice: 950,
      totalSeats: 35,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-WRK-PHO-03',
      name: 'Street & Documentary Photography Walk',
      venue: 'Fort Heritage Precinct',
      city: 'Kochi',
      category: 'Workshop',
      description:
        'Golden-hour composition masterclass followed by live Lightroom color grading critique.',
      imageUrl: '/images/event-workshop.svg',
      dateTime: daysFromNow(23, 16),
      ticketPrice: 799,
      totalSeats: 40,
      status: EventStatus.ACTIVE,
    },

    // Cultural festivals (3)
    {
      eventCode: 'EVT-CUL-01',
      name: 'Jaipur Lanterns & Heritage Folk Festival',
      venue: 'Albert Hall Lawns',
      city: 'Jaipur',
      category: 'Cultural',
      description:
        'Evening celebration of Rajasthani folk music, puppetry, artisanal craft bazaars, and illuminated palace projections.',
      imageUrl: '/images/event-cultural.svg',
      dateTime: daysFromNow(25, 18),
      ticketPrice: 599,
      totalSeats: 350,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-CUL-02',
      name: 'Deccan Harvest & Craft Confluence',
      venue: 'Shilparamam Cultural Village',
      city: 'Hyderabad',
      category: 'Cultural',
      description:
        'Showcasing regional handlooms, Kuchipudi recitals, culinary pop-ups, and evening percussion circles.',
      imageUrl: '/images/event-cultural.svg',
      dateTime: daysFromNow(18, 17),
      ticketPrice: 399,
      totalSeats: 400,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-CUL-03',
      name: 'Sabarmati Riverfront Garba & Crafts Gala',
      venue: 'Sabarmati Event Grounds',
      city: 'Ahmedabad',
      category: 'Cultural',
      description:
        'Vibrant folk dance showcase, live dhol ensembles, and curated textile exhibitions along the riverfront.',
      imageUrl: '/images/event-cultural.svg',
      dateTime: daysFromNow(27, 19),
      ticketPrice: 499,
      totalSeats: 500,
      status: EventStatus.ACTIVE,
    },

    // College events (2)
    {
      eventCode: 'EVT-COL-01',
      name: 'TechnoSpark Annual Campus Hackathon & Expo',
      venue: 'IIT Madras Research Park Auditorium',
      city: 'Chennai',
      category: 'College',
      description:
        'Inter-collegiate robotics showcase, 24-hour product sprint finale, and indie band night.',
      imageUrl: '/images/event-college.svg',
      dateTime: daysFromNow(10, 10),
      ticketPrice: 299,
      totalSeats: 300,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-COL-02',
      name: 'Aura Youth Cultural & Battle of Bands',
      venue: 'St. Xavier’s Main Quadrangle',
      city: 'Mumbai',
      category: 'College',
      description:
        'Flagship inter-college fest featuring street dance battles, acoustic face-offs, and a headliner DJ set.',
      imageUrl: '/images/event-college.svg',
      dateTime: daysFromNow(26, 17),
      ticketPrice: 349,
      totalSeats: 400,
      status: EventStatus.ACTIVE,
    },

    // Business conferences (3)
    {
      eventCode: 'EVT-BIZ-01',
      name: 'India SaaS & Founders Growth Summit',
      venue: 'The Ritz-Carlton Grand Ballroom',
      city: 'Bengaluru',
      category: 'Business',
      description:
        'Playbooks on enterprise GTM, unit economics, and AI product monetization from 30+ SaaS founders and VCs.',
      imageUrl: '/images/event-business.svg',
      dateTime: daysFromNow(29, 9),
      ticketPrice: 3999,
      totalSeats: 200,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-BIZ-02',
      name: 'FinTech & Digital Payments Conclave',
      venue: 'Taj Lands End Convention Hall',
      city: 'Mumbai',
      category: 'Business',
      description:
        'Executive panels on UPI global corridors, embedded credit, and next-gen regulatory compliance.',
      imageUrl: '/images/event-business.svg',
      dateTime: daysFromNow(21, 9),
      ticketPrice: 4999,
      totalSeats: 180,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-BIZ-03',
      name: 'D2C Brand & Supply Chain Forum',
      venue: 'ITC Maurya Ballroom',
      city: 'Delhi',
      category: 'Business',
      description:
        'Retail omnichannel strategies, quick-commerce scaling, and sustainable packaging roundtables.',
      imageUrl: '/images/event-business.svg',
      dateTime: daysFromNow(32, 10),
      ticketPrice: 2999,
      totalSeats: 210,
      status: EventStatus.ACTIVE,
    },

    // Dance and entertainment shows (2)
    {
      eventCode: 'EVT-DNC-01',
      name: 'Rhythm & Neon Contemporary Dance Spectacular',
      venue: 'Sir Mutha Venkatasubba Rao Concert Hall',
      city: 'Chennai',
      category: 'Dance & Entertainment',
      description:
        'High-energy contemporary and hip-hop choreography synchronized with LED motion-tracked stage visuals.',
      imageUrl: '/images/event-dance.svg',
      dateTime: daysFromNow(8, 19),
      ticketPrice: 899,
      totalSeats: 220,
      status: EventStatus.ACTIVE,
    },
    {
      eventCode: 'EVT-DNC-02',
      name: 'Bollywood Broadway Musical Extravaganza',
      venue: 'Science City Grand Auditorium',
      city: 'Kolkata',
      category: 'Dance & Entertainment',
      description:
        'Full theatrical musical production featuring 50 performers, live brass sections, and dazzling costumes.',
      imageUrl: '/images/event-dance.svg',
      dateTime: daysFromNow(17, 19),
      ticketPrice: 1199,
      totalSeats: 320,
      status: EventStatus.ACTIVE,
    },
  ];
}

export async function seedEvents(prisma: PrismaClient) {
  const events = getSampleEvents();
  const results = [];

  for (const ev of events) {
    const existing = await prisma.event.findUnique({
      where: { eventCode: ev.eventCode },
    });

    if (existing) {
      results.push(existing);
      continue;
    }

    const record = await prisma.event.create({
      data: {
        ...ev,
        availableSeats: ev.totalSeats,
      },
    });
    results.push(record);
  }

  return results;
}
