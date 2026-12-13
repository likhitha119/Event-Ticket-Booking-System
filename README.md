# StagePulse — Event Ticket Booking System (TDD Kata)

A full-stack, database-driven Event Ticket Booking System built from scratch following strict Test-Driven Development (RED → GREEN → REFACTOR) with a React + TypeScript + Tailwind CSS frontend and a Node.js + Express + Prisma + SQLite backend.

---

## Project Overview

StagePulse allows visitors to discover upcoming live events, search and filter by category, venue, date range, and price range, register and authenticate with JWTs, reserve tickets with real-time seat availability, view booking history, and cancel eligible bookings before an event begins. Administrators have a dedicated operations console to create, edit, delete, and add seats to events as well as monitor customer bookings and revenue.

All user, event, and booking data is persisted in a local SQLite database file (`backend/prisma/dev.db`) via Prisma ORM, with transactional seat locking to prevent concurrent booking oversells.

---

## Main Features

- **Authentication & Role-Based Authorization**
  - User registration (`POST /api/auth/register`) with bcrypt password hashing (`10` salt rounds) and strict `USER` role enforcement (callers cannot self-register as `ADMIN`).
  - User login (`POST /api/auth/login`) returning signed JWTs.
  - Protected routes verified via `authenticate` and `requireAdmin` middleware.
- **Dynamic Event Discovery & Search**
  - Seeded with **28 realistic upcoming events** across **10 categories** (`Music`, `Technology`, `Sports`, `Theatre`, `Comedy`, `Workshop`, `Cultural`, `College`, `Business`, `Dance & Entertainment`) with INR (`₹`) pricing and city metadata.
  - Upcoming event listing (`GET /api/events`) automatically excludes past or cancelled events.
  - Multi-criteria search (`GET /api/events/search`) supporting event name/keyword, city, venue, category, date range, minimum price, and maximum price.
- **Reservation Holds, UPI Checkout & Payment Verification**
  - Booking (`POST /api/events/:id/book`) places a temporary 10-minute seat hold (`PENDING`, `expiresAt`) inside an atomic transaction (`prisma.$transaction`) so concurrent requests cannot oversell seats and unpaid holds automatically expire and restore seats.
  - UPI Checkout (`POST /api/payments/create-order`, `POST /api/payments/verify`, `GET /api/payments/:id/status`) supports `MOCK_SANDBOX` mode (UPI ID, UPI QR, Google Pay, PhonePe, Paytm, plus failed-payment retry) with HMAC-SHA256 signature verification and Razorpay-ready backend design.
- **Automated PDF Tickets & QR Verification**
  - Verified payments automatically generate individual `Ticket` units (`ticketNumber` + non-guessable `verificationToken`) and stream A4 printable multi-page PDF tickets (`GET /api/bookings/:id/ticket`) with embedded QR codes via `pdfkit` and `qrcode`.
  - Ticket QR verification (`GET /api/tickets/verify/:ticketId`) checks ticket existence, booking confirmation, and cancellation state without leaking private customer details publicly.
- **Admin Operations Console**
  - Create, edit, and delete events; add seats (`POST /api/events/:id/add-seats`); verify ticket QR codes; and view summary analytics (counting only verified `SUCCESS` payments as revenue).

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite, HTML5, CSS3, Tailwind CSS, React Router, Axios, Lucide React |
| **Backend** | Node.js, TypeScript, Express.js, Zod, JSON Web Tokens (`jsonwebtoken`), `bcrypt`, Prisma ORM |
| **Database** | SQLite (persistent `dev.db` for development, `test.db` for automated tests) |
| **Testing** | Vitest, Supertest, React Testing Library, `@testing-library/jest-dom`, `@testing-library/user-event`, `@vitest/coverage-v8` |

---

## Project Folder Structure

```text
event-ticket-booking/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   │   ├── auth.login.test.ts
│   │   ├── auth.register.test.ts
│   │   ├── bookings.test.ts
│   │   ├── events.test.ts
│   │   ├── globalSetup.ts
│   │   └── setup.ts
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── vitest.config.ts
├── frontend/
│   ├── public/images/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── test/
│   │   ├── types/
│   │   ├── App.tsx
│   │   ├── index.css
│   │   ├── main.tsx
│   │   └── vite-env.d.ts
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── vitest.config.ts
├── prompts/
│   ├── README.md
│   └── antigravity-conversation.jsonl
├── screenshots/
│   ├── 01-landing-page.png
│   ├── 02-events-dashboard.png
│   ├── 03-event-details-booking.png
│   ├── 04-my-bookings.png
│   └── 05-admin-dashboard.png
├── .gitignore
└── README.md
```

---

## Database Design

Defined in [schema.prisma](file:///C:/Users/likhi/.gemini/antigravity/scratch/event-ticket-booking/backend/prisma/schema.prisma):

- **User**: `id` (CUID), `name`, `email` (unique), `password` (bcrypt hash), `role` (`USER` | `ADMIN`, default `USER`), `createdAt`.
- **Event**: `id` (CUID), `eventCode` (unique), `name`, `venue`, `category`, `description?`, `imageUrl?`, `dateTime`, `ticketPrice`, `totalSeats`, `availableSeats`, `createdAt`, `updatedAt`. Indexed on `dateTime`, `category`, `venue`, and `ticketPrice`.
- **Booking**: `id` (CUID), `userId`, `eventId`, `tickets`, `totalPrice`, `bookedAt`, `status` (`CONFIRMED` | `CANCELLED`, default `CONFIRMED`). Indexed on `userId`, `eventId`, and `status`.
- **Relationships & Cascading**: `User` 1→N `Booking` and `Event` 1→N `Booking` with `onDelete: Cascade`.
- **Concurrency Control**: Ticket booking performs an atomic conditional `updateMany` (`where: { id, dateTime: { gt: now }, availableSeats: { gte: tickets } }`) inside `prisma.$transaction` with transient SQLite lock retry handling, preventing overselling under concurrent requests.

---

## API Endpoint Documentation

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Public. Registers a `USER` account (`name`, `email`, `password`). Returns `201` with `{ user, token }`.
- `POST /api/auth/login` — Public. Authenticates user credentials (`email`, `password`). Returns `200` with `{ user, token }`.
- `GET /api/auth/me` — Authenticated. Returns current user profile.

### Events (`/api/events`)
- `GET /api/events` — Public. Lists upcoming events (`dateTime > now`) sorted ascending.
- `GET /api/events/search` — Public. Filters upcoming events by `q`, `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`.
- `GET /api/events/:id` — Public. Fetches single event details.
- `POST /api/events` — Admin only. Creates a new event with unique `eventCode`.
- `PUT /api/events/:id` — Admin only. Updates event details and recalculates `availableSeats` safely if `totalSeats` changes.
- `DELETE /api/events/:id` — Admin only. Deletes an event.
- `POST /api/events/:id/add-seats` — Admin only. Increments `totalSeats` and `availableSeats` by `{ seats }`.
- `GET /api/events/admin/overview` — Admin only. Returns summary metrics, all events, and all customer bookings.

### Bookings & Tickets (`/api/events/:id/book`, `/api/bookings`, `/api/payments`, `/api/tickets`)
- `POST /api/events/:id/book` — Authenticated. Places a 10-minute `PENDING` seat hold (`{ tickets }`, `int >= 1`). Returns `201` with `{ booking }`.
- `POST /api/payments/create-order` — Authenticated. Creates a `PENDING` UPI payment order (`INR`) for an active reservation.
- `POST /api/payments/sandbox-callback` — Authenticated (`MOCK_SANDBOX` mode). Simulates UPI gateway response with HMAC-SHA256 signature.
- `POST /api/payments/verify` — Authenticated. Verifies HMAC-SHA256 signature, confirms booking, and generates individual `Ticket` records.
- `GET /api/payments/:id/status` — Authenticated (owner or admin). Fetches payment status.
- `GET /api/bookings/me` — Authenticated. Lists the signed-in user's bookings.
- `GET /api/bookings/:id` — Authenticated (owner or admin). Fetches single booking with payments and tickets.
- `GET /api/bookings/:id/ticket` — Authenticated (owner or admin). Streams downloadable A4 PDF ticket(s) for `CONFIRMED` bookings.
- `POST /api/bookings/:id/cancel` — Authenticated (owner only). Cancels a `PENDING`/`CONFIRMED` booking before event start and restores `availableSeats`.
- `GET /api/tickets/verify/:ticketId` — Public/optional-auth. Verifies ticket QR token/number without exposing private customer details publicly.
- `POST /api/tickets/verify/:ticketId/check-in` — Admin only. Marks a valid ticket as `USED` at venue entry and prevents reuse.

---

## Installation & Setup

### Prerequisites
- Node.js 20+ (verified with Node `v22.15.1`)
- npm 10+

### 1. Environment Variable Configuration

Copy `.env.example` to `.env` in `backend/` (and optionally `frontend/`):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Key `backend/.env` variables:
- `PORT=5000`
- `DATABASE_URL="file:./dev.db"`
- `JWT_SECRET` — strong secret key for signing JWT tokens
- `JWT_EXPIRES_IN="1d"`
- `CORS_ORIGIN="http://localhost:5173"`
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` — used exclusively by the database seed script (`prisma/seed.ts`) to provision the initial admin account without hardcoding production credentials in source code.

### 2. Backend Setup, Migration & Seed

```bash
cd backend
npm install
npx prisma validate
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
```

### 3. Frontend Setup

```bash
cd frontend
npm install
```

---

## How to Run the Application

Open two terminals:

**Terminal 1 — Backend API (`http://localhost:5000`)**
```bash
cd backend
npm run dev
# Or for production build:
# npm run build && npm start
```

**Terminal 2 — Frontend App (`http://localhost:5173`)**
```bash
cd frontend
npm run dev
```

Visit `http://localhost:5173` in your browser.

### Admin Login Setup Instructions
The initial admin account is provisioned from environment variables (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` in `backend/.env`) when running `npm run prisma:seed`. With the default `.env.example` values for local development:
- Email: `admin@eventhub.local`
- Password: `ChangeMeAdmin123!`

Change `ADMIN_PASSWORD` and `JWT_SECRET` in `backend/.env` before deploying to any shared or production environment.

---

## How to Run Tests & Coverage

**Backend Tests (Vitest + Supertest)**
```bash
cd backend
npm test
npm run test:coverage
```

**Frontend Tests (Vitest + React Testing Library)**
```bash
cd frontend
npm test
npm run test:coverage
```

**Production Builds**
```bash
cd backend && npm run build
cd frontend && npm run build
```

---

## Test Coverage Report

### Backend (`backend/npm run test:coverage`) — 48/48 tests passing across 8 suites
- **All files:** `88.29%` Statements | `73.7%` Branches | `97.05%` Functions | `88.29%` Lines

### Frontend (`frontend/npm run test:coverage`) — 18/18 tests passing across 11 suites
- **All files:** `81.28%` Statements | `70.69%` Branches | `61.53%` Functions | `81.28%` Lines
- `src/pages/`: `86.65%` Statements (`LoginPage.tsx` `100%`, `LandingPage.tsx` `95.93%`, `RegisterPage.tsx` `94.81%`, `CheckoutPaymentPage.tsx` `87.42%`, `EventDetailsPage.tsx` `87.19%`, `BookingConfirmationPage.tsx` `85.02%`, `MyBookingsPage.tsx` `84.92%`, `AdminDashboardPage.tsx` `83.04%`, `EventsPage.tsx` `82.07%`)

---

## Production Deployment (Vercel + PostgreSQL + Backend)

- **Frontend (Vercel):** Configured with [vercel.json](frontend/vercel.json) SPA rewrites (`/(.*) -> /index.html`). Set `VITE_API_URL=https://<your-backend-domain>/api` in Vercel environment variables.
- **Backend + PostgreSQL (Render / Docker):**
  - PostgreSQL Prisma schema: [schema.postgresql.prisma](backend/prisma/schema.postgresql.prisma)
  - Render Blueprint: [render.yaml](render.yaml) (provisions `stagepulse-db` PostgreSQL + `stagepulse-api` Node service with `npm run build:prod` & `npm run start:prod`)
  - Container image: [Dockerfile](backend/Dockerfile)
  - Required backend production env vars: `DATABASE_URL` (PostgreSQL), `JWT_SECRET`, `PAYMENT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGIN`, and `ALLOW_VERCEL_PREVIEWS=true`.

---

## Screenshots

1. **Landing Page** (`screenshots/01-landing-page.png`)  
   ![Landing Page](screenshots/01-landing-page.png)
2. **Events Dashboard & Filters** (`screenshots/02-events-dashboard.png`)  
   ![Events Dashboard](screenshots/02-events-dashboard.png)
3. **Event Details & Booking Confirmation** (`screenshots/03-event-details-booking.png`)  
   ![Event Details](screenshots/03-event-details-booking.png)
4. **My Bookings & Cancellation** (`screenshots/04-my-bookings.png`)  
   ![My Bookings](screenshots/04-my-bookings.png)
5. **Admin Dashboard** (`screenshots/05-admin-dashboard.png`)  
   ![Admin Dashboard](screenshots/05-admin-dashboard.png)

---

## Known Limitations

- SQLite is configured for single-node local persistence; high-throughput multi-instance production deployments should switch the Prisma datasource provider to PostgreSQL (`SELECT ... FOR UPDATE` or serializable transactions).
- Event imagery defaults to bundled category SVG banners (`/images/event-*.svg`) unless an admin provides an external image URL.
- No payment gateway integration is included; ticket prices and confirmed totals represent mock checkout amounts persisted at booking time.

---

## My AI Usage

Both **Antigravity** and **ChatGPT** were used during this project in a transparent engineering workflow:

- **Project Planning:** Antigravity and ChatGPT were used to break down the full-stack requirements into incremental TDD slices (authentication, event CRUD/search, transactional booking/cancellation, and React frontend views), design the normalized Prisma SQLite schema, and structure the monorepo cleanly.
- **Code Generation & Debugging:** Antigravity generated the initial Express routes, Zod validators, Prisma service logic, Tailwind-styled React pages, and TypeScript configurations, and helped diagnose Express v5 `req.params` typing errors and Vite `ImportMeta.env` TypeScript configuration issues.
- **Test Creation & Improvement:** AI assisted in drafting Supertest API tests (including concurrent booking oversell tests with `Promise.all`) and React Testing Library component tests following the RED → GREEN → REFACTOR cycle.
- **Review & Modification:** Generated code was reviewed and verified by executing `vitest`, `tsc`, `prisma migrate`, `prisma seed`, live REST persistence checks across server restarts, and end-to-end browser verification across every route. Where issues were found (such as Express v5 `req.params.id` array union types, `imageUrl` validator rejecting local `/images/*.svg` paths, and ambiguous text selectors in `EventDetailsPage.test.tsx`), the code and tests were updated and re-run until all checks passed.
- **What Was Learned:** Combining atomic SQLite conditional updates (`updateMany` with `availableSeats >= tickets`) inside Prisma transactions prevents race-condition overselling cleanly without needing external locks, and strict RED-before-GREEN discipline catches route ordering and validation edge cases early.
