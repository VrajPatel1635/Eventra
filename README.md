# Eventra — Box Office & Event Ticket Booking System

Eventra is a full-stack event ticketing and box-office management platform built with strict Test-Driven Development (TDD) on Node.js, Express 5, MongoDB Atlas, and a React + Tailwind CSS v4 frontend priced in **INR (`₹` / `en-IN`)**.

## Table of Contents
- [Live Deployment](#live-deployment)
- [Key Features](#key-features)
- [Architecture & Key Engineering Decisions](#architecture--key-engineering-decisions)
- [REST API Endpoints](#rest-api-endpoints)
- [Local Setup & Running](#local-setup--running)
- [Admin Demo Access](#admin-demo-access)
- [Screenshots](#screenshots)
- [My Contributions & Engineering Impact](#my-contributions--engineering-impact)
- [My AI Usage](#my-ai-usage)
- [License & Disclaimer](#license--disclaimer)

---

## Live Deployment

| Service | Platform | Live URL |
| --- | --- | --- |
| **Frontend Web App** | Vercel | https://eventra-ticket.vercel.app |
| **Backend REST API** | Render | https://eventra-ewjv.onrender.com |
| **Health Check** | Render | https://eventra-ewjv.onrender.com/api/health |

> **Cold-Start Note:** The backend runs on Render's free tier, so the first request after idle periods may take ~30–50 seconds while the server wakes up. Frontend `/api/*` requests are proxied through Vercel so refresh-token `httpOnly` cookies stay first-party across browsers.

---

## Key Features

### Public & Attendee Portal
- **Landing Showcase (`/`):** Editorial hero with an animated auto-cycling specimen pass preview across categories, role breakdown, and role-aware actions.
- **Session & Pass Security:** Email/password registration (forced to `user` role) and login issuing short-lived in-memory JWT access tokens paired with `httpOnly` rotating refresh cookies.
- **Upcoming Events Discovery (`/events`):** Multi-filter schedule search across event name, venue, category (`concert`, `conference`, `sports`, `theatre`, `workshop`, `festival`, `other`), date range, and INR price brackets with clear seat states (`Available`, `Limited` for `<= 10` seats, `Sold out`, `Started`).
- **Concurrency-Safe Ticket Booking:** Whole-ticket booking stepper (`1..seatsAvailable`) with live INR calculation, atomic backend seat reservation, and instant UI seat refresh on `201` success or `409` concurrency conflicts.
- **My Bookings & Refund Tracking (`/bookings`):** Newest-first pass history showing locked INR face-value totals via immutable `eventSnapshot` (surviving event edits or deletion), pre-start user cancellation, cancellation audit trail (`cancelledBy`, `cancellationReason`, `cancelledAt`), and 3-state refund badges (`No Refund Due`, `Refund Pending`, `Refund Processed`).

### Organizer Admin Console (`/admin`)
- **Box-Office Control Ledger:** Live schedule summary (`Listed`, `Scheduled`, `Cancelled`, `Open Seats`) with status tabs (`All Listed`, `Scheduled`, `Cancelled`) showing all events in the database, including past showtime badges and cancelled event timestamps.
- **Event Lifecycle Management:** Create and update events with uppercase normalized `eventCode` enforcement (`409` conflict guard), atomic seat inventory additions (`POST /api/events/:id/add-seats`), and conflict-safe deletion (`DELETE /api/events/:id` blocked when confirmed bookings exist).
- **Cancellation Cascade & Batch Refunds:** Cancel scheduled events (`POST /api/events/:id/cancel`), cascade active confirmed bookings to `cancelled` (`cancelledBy: 'admin'`), inspect per-event attendee rosters and INR accounting (`GET /api/events/:id/bookings`), and settle pending INR refunds in one batch (`POST /api/events/:id/process-refunds`).
- **Role-Separated Portals:** Admins are automatically routed to `/admin` and blocked from attendee routes (`/events`, `/bookings`), while non-admin users cannot access `/admin`.

---

## Architecture & Key Engineering Decisions

### System & Website Architecture

```mermaid
flowchart TB
    Browser["Browser Client - React 19 + Tailwind v4 + Framer Motion"]

    subgraph Vercel["Vercel Hosting and Edge Proxy"]
        SPA["Role-Isolated SPA Routes<br/>Public: / | Guest: /login, /register<br/>Attendee: /events, /bookings | Admin: /admin"]
        Client["Client State and API Layer<br/>AuthContext with In-Memory JWT + ThemeContext<br/>Axios client.js Single-Flight 401 Refresh Queue"]
        Edge["vercel.json Rewrites and Headers<br/>/api/* Proxy for First-Party Cookies + /(.*) SPA Fallback"]
        SPA --> Client --> Edge
    end

    subgraph Render["Render API Service - Node.js + Express 5"]
        Security["HTTP Pipeline<br/>trust proxy -> Helmet -> CORS -> JSON 100kb -> cookie-parser"]
        Guards["Middleware Guards<br/>rateLimit -> authenticate JWT -> requireRole -> Zod validate"]
        Layers["Layered Architecture<br/>routes -> controllers -> services -> repositories"]
        Models["Mongoose Models<br/>User • RefreshToken • Event • Booking"]
        Security --> Guards --> Layers --> Models
    end

    subgraph Atlas["MongoDB Atlas"]
        AppDB[("eventra_dev / prod<br/>Live Collections")]
        TestDB[("eventra_test<br/>Vitest Integration Suite")]
    end

    Browser --> SPA
    Edge -->|"HTTPS /api/*"| Security
    Models -->|"Atomic $inc Seat Locks and Indexes"| AppDB
    Models -.->|"NODE_ENV=test Isolation Guard"| TestDB
```

### 1. Layer-Based Backend & SOLID Dependency Injection
- Structured strictly around `Routes -> Controllers -> Services -> Repositories -> Models` (`backend/src/`):
  - `schemas/` validate HTTP payloads/params/queries with Zod via `validate.middleware.js`.
  - `controllers/` handle HTTP serialization and `httpOnly` cookie attachment/clearing.
  - `services/` enforce business rules and expose factory constructors (`createAuthService`, `createEventService`, `createBookingService`) with injected repository/config dependencies for fast, isolated unit testing (`111` unit tests).
  - `repositories/` encapsulate Mongoose queries and atomic MongoDB operations.
  - `errors/AppError.js` + `error.middleware.js` map domain errors (`400`, `401`, `403`, `404`, `409`), Zod validation issues, Mongoose `CastError`, and Mongo `11000` duplicate-key collisions to consistent JSON responses.

### 2. MongoDB Atlas Isolation (Zero In-Memory DBs)
- Environment contracts in `backend/src/config/env.js` validate distinct `MONGO_DATABASE_URL_DEV` (`eventra_dev`) and `MONGO_DATABASE_URL_TEST` (`eventra_test`) URIs with Zod at startup.
- `backend/tests/setup/db.setup.js` enforces a hard safety lock: integration tests refuse to run outside `NODE_ENV=test` or if the resolved database matches `MONGO_DATABASE_URL_DEV` or `eventra_dev`.

### 3. Rotating Refresh Tokens, Reuse Detection & Single-Flight Queue
- **Backend (`auth.service.js`, `utils/jwt.js`, `utils/cookie.js`):** Access JWTs remain short-lived (`15m` default) while refresh tokens are stored as SHA-256 hashes in `RefreshToken` (with Mongo TTL expiry) tied to a session `familyId` inside an `httpOnly` cookie scoped to `/api/auth`. Every `/api/auth/refresh` atomically marks the prior token `revokedAt` with `replacedByTokenHash` and issues a fresh pair; replaying an already-revoked token immediately revokes the entire `familyId` chain and returns `401`. Auth routes (`/register`, `/login`, `/refresh`) are protected by `express-rate-limit` (`20` requests per `15` minutes; skipped in `NODE_ENV=test`).
- **Frontend (`frontend/src/api/client.js`):** Keeps the access token strictly in memory (never `localStorage`) and serializes concurrent 401 refresh retries plus React StrictMode session bootstrap through a single shared `activeRefreshPromise` (`refreshSession()`) so rotated cookies are never replayed concurrently.

### 4. Concurrency-Safe Atomic Booking & Cancellation
- **Atomic Seat Reservation (`event.repository.js` & `booking.service.js`):** `reserveEventSeats` executes a single atomic `Event.findOneAndUpdate` requiring `status !== 'cancelled'`, `seatsAvailable >= tickets`, and `dateTime > now` alongside `$inc: { seatsAvailable: -tickets }`. If two users race for the last seats, the winner gets `201` and the second gets `409 Conflict` (`Event is sold out` / `Only N seat(s) available`). If persisting the `Booking` document throws after seat decrement, `compensateSeatReservation` restores the seats.
- **Atomic Double-Cancel Guard (`booking.repository.js`):** `cancelConfirmedBooking` conditionally transitions `status: 'confirmed'` -> `'cancelled'` owned by `userId`. Concurrent cancel attempts return `409 Conflict` without ever restoring `seatsAvailable` twice.

### 5. Safe Delete vs. Admin Cancel Cascade, Snapshots & 3-State Refunds
- **Delete vs. Cancel:** `DELETE /api/events/:id` blocks with `409 Conflict` whenever active `confirmed` bookings exist, preserving attendee records. To call off a booked event, admins use `POST /api/events/:id/cancel`, which atomically marks the event `cancelled` (`cancelledAt`), cascades all active `confirmed` bookings to `cancelled` (`cancelledBy: 'admin'`, `cancellationReason: 'Event cancelled by admin'`), excludes cancelled events from public `/events` and `/events/search`, and blocks further bookings or seat additions (`409`).
- **Immutable Snapshots & Refund Accounting:** Every booking snapshots `{ eventCode, name, venue, category, dateTime, ticketPrice }`, `totalPrice` (2-decimal INR rounding), and `currency: 'INR'` so later event price updates or event deletion never alter receipt history (`eventDetails` falls back to `eventSnapshot`). Paid cancelled bookings (`totalPrice > 0`) transition to `refundStatus: 'pending'`, while free (`₹0`) or active bookings remain `'not_applicable'`. Admins can settle pending refunds atomically per event via `POST /api/events/:id/process-refunds` (`refundStatus: 'processed'`, `refundedAt`).

### 6. Frontend Design System, Search & Routing
- **Printed-Ticket Theme (`frontend/src/styles/index.css`):** Custom Light (`Parchment #F7F5F0` / `Paper #FFFFFF` / `Ember #C23616`) and Dark (`Void #0C0D10` / `Surface #15171B` / `Ember #FF6B45`) CSS design tokens paired with `Space Grotesk`, `Plus Jakarta Sans`, and `JetBrains Mono` (`tabular-nums`), notched `.ticket-divider` surfaces, Lenis smooth scroll (`prefers-reduced-motion` aware), and `MotionConfig reducedMotion="user"`.
- **Debounced Cancellable Search (`useEvents.js`):** Queries `GET /api/events` when filters are empty and `GET /api/events/search` when filters are active, with a `300ms` debounce, `AbortController` stale-request cancellation, and inverted date/price validation.
- **Role-Based Route Isolation (`ProtectedRoute.jsx` & `App.jsx`):** `/` renders the public `LandingPage`, `/login` and `/register` are wrapped in `GuestOnlyRoute`, `/events` and `/bookings` enforce `<ProtectedRoute userOnly />` (redirecting admins to `/admin`), and `/admin` enforces `<ProtectedRoute requireAdmin />`.

---

## REST API Endpoints

All endpoints are mounted under `/api` in `backend/src/app.js`. Events & bookings require `Authorization: Bearer <accessToken>`; admin endpoints additionally enforce `requireRole('admin')`.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ status, database }` (`200` connected, `503` disconnected) |
| `POST` | `/api/auth/register` | Public (rate-limited) | Register standard `user`, returns `{ accessToken, user }` + `httpOnly` refresh cookie |
| `POST` | `/api/auth/login` | Public (rate-limited) | Authenticate credentials, returns `{ accessToken, user }` + `httpOnly` refresh cookie |
| `POST` | `/api/auth/refresh` | Public (rate-limited) | Rotate `httpOnly` refresh cookie, detect token reuse, issue new `accessToken` |
| `POST` | `/api/auth/logout` | Public | Revoke refresh token family (if cookie valid/present) and clear cookie (`200`) |
| `GET` | `/api/auth/me` | Authenticated | Return safe profile `{ user }` for the active access JWT |
| `GET` | `/api/events` | Authenticated | List upcoming scheduled events ascending; admin `?includePast=true` returns all; optional `?page=&limit=` |
| `GET` | `/api/events/search` | Authenticated | Filter scheduled events (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, optional pagination) |
| `GET` | `/api/events/:id` | Authenticated | Fetch single event details by ObjectId (`400` invalid id, `404` missing) |
| `POST` | `/api/events` | Admin | Create event (`201`) with normalized unique uppercase `eventCode` (`409` duplicate) |
| `PUT` | `/api/events/:id` | Admin | Partial or full update (`409` if event cancelled or colliding `eventCode`) |
| `POST` | `/api/events/:id/add-seats` | Admin | Atomically increment `seatsAvailable` by whole `seats >= 1` (`409` if cancelled) |
| `POST` | `/api/events/:id/cancel` | Admin | Cancel scheduled event and cascade `confirmed` bookings to `cancelled` + pending INR refunds |
| `DELETE` | `/api/events/:id` | Admin | Delete event cleanly if zero `confirmed` bookings exist (`409` conflict guard otherwise) |
| `GET` | `/api/events/:id/bookings` | Admin | Return `{ event, bookings, summary }` with safe attendee details and INR revenue/refund totals |
| `POST` | `/api/events/:id/process-refunds` | Admin | Atomically transition all `'pending'` cancelled bookings for an event to `'processed'` |
| `POST` | `/api/events/:id/book` | Authenticated | Atomically reserve `tickets >= 1`, lock INR price in `eventSnapshot`, return `{ booking }` (`201`) |
| `GET` | `/api/bookings/me` | Authenticated | Return caller's bookings newest-first with snapshot fallback and optional `?page=&limit=` |
| `POST` | `/api/bookings/:id/cancel` | Authenticated (Owner) | Pre-start cancel, atomically guard double-cancel (`409`), restore seats, mark paid passes `'pending'` refund |

---

## Local Setup & Running

### Prerequisites
- **Node.js** v20+ (tested on Node ESM environment) and `npm`
- **MongoDB Atlas** cluster with two distinct database names (e.g., `eventra_dev` and `eventra_test`)

### 1. Configure & Start the Backend
```bash
cd backend
npm install
```

Copy `backend/.env.example` to `backend/.env` and fill in your local values (never commit `backend/.env`):
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

MONGO_DATABASE_URL_DEV=mongodb+srv://<username>:<password>@<cluster-url>/eventra_dev?retryWrites=true&w=majority
MONGO_DATABASE_URL_TEST=mongodb+srv://<username>:<password>@<cluster-url>/eventra_test?retryWrites=true&w=majority

JWT_ACCESS_SECRET=<64-byte-hex-secret-1>
JWT_REFRESH_SECRET=<64-byte-hex-secret-2>
ACCESS_TOKEN_EXPIRES_IN=15m
REFRESH_TOKEN_TTL_DAYS=7

REFRESH_COOKIE_NAME=refreshToken
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax

ADMIN_NAME=System Admin
ADMIN_EMAIL=admin@eventra.local
ADMIN_PASSWORD=<strong-admin-password>
```

> **Cross-Domain Deployment Note:** Express configures `app.set('trust proxy', 1)` and validates `CLIENT_URL` CORS origins. For cross-domain HTTPS hosting (e.g., Render + Vercel), set `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, and include the deployed frontend origin in `CLIENT_URL`.

Seed initial data and start the API server:
```bash
npm run seed:admin     # Idempotently creates the admin user from ADMIN_* env vars
npm run seed:events    # Idempotently seeds 9 Indian sample events across categories & UI states
npm run dev            # Starts Express server with --watch on http://localhost:5000
```

### 2. Configure & Start the Frontend
```bash
cd frontend
npm install
```

Copy `frontend/.env.example` to `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

Run the Vite dev server or production checks:
```bash
npm run dev            # Opens client on http://localhost:5173
npm run lint           # Runs ESLint checks
npm run build          # Builds production assets into frontend/dist/
```

### 3. Running Tests
```bash
cd backend
npm test               # Runs all 13 unit + Atlas integration suites (162 tests)
npm run test:coverage  # Runs Vitest with V8 coverage report
```
See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for the latest observed test and V8 coverage results.

---

## Admin Demo Access

Use these demo organizer credentials to inspect `/admin` (Event CRUD, Add Seats, Cancel Event Cascade, Attendee Rosters, and Batch Refunds):

| Field | Value |
| --- | --- |
| **Role** | `admin` |
| **Email** | `admin@eventra.local` |
| **Password** | `Vraj@random` |

> **Local DB Note:** Make sure `ADMIN_EMAIL=admin@eventra.local` and `ADMIN_PASSWORD=Vraj@random` are set in `backend/.env` and run `npm run seed:admin` inside `backend/` before signing in on `/login`. Re-running `seed:admin` is idempotent and leaves an existing admin account unchanged. For testing the attendee portal (`/events` and `/bookings`), register any standard user account on `/register`.

---

## Screenshots

| Screen | Theme | Image Path |
| --- | --- | --- |
| Public Landing Showcase | Light (`Parchment`) | `docs/screenshots/01-landing-light.png` |
| Sign-In Page | Dark (`Void`) | `docs/screenshots/02-auth-login-dark.png` |
| Events Dashboard & Filters | Light (`Parchment`) | `docs/screenshots/03-events-dashboard-light.png` |
| Ticket Booking Modal | Dark (`Void`) | `docs/screenshots/04-booking-modal-dark.png` |
| My Bookings & Refund Ledger | Light (`Parchment`) | `docs/screenshots/05-my-bookings-light.png` |
| Admin Box-Office Control Console | Dark (`Void`) | `docs/screenshots/06-admin-console-dark.png` |
| Admin Event Roster & Batch Refunds | Light (`Parchment`) | `docs/screenshots/07-admin-event-roster-light.png` |

![Public Landing Showcase (Light)](docs/screenshots/01-landing-light.png)
![Sign-In Page (Dark)](docs/screenshots/02-auth-login-dark.png)
![Events Dashboard & Filters (Light)](docs/screenshots/03-events-dashboard-light.png)
![Ticket Booking Modal (Dark)](docs/screenshots/04-booking-modal-dark.png)
![My Bookings & Refund Ledger (Light)](docs/screenshots/05-my-bookings-light.png)
![Admin Box-Office Control Console (Dark)](docs/screenshots/06-admin-console-dark.png)
![Admin Event Roster & Batch Refunds (Light)](docs/screenshots/07-admin-event-roster-light.png)

---

## My Contributions & Engineering Impact

Beyond orchestrating development and reviewing every diff before committing, I actively drove the system architecture, product rules, and UX decisions across the stack:

- **Backend Structure & Security Choices:** Chose ES Modules JavaScript + Zod runtime validation, enforced refactoring the backend into a clean layer-based architecture (`models/`, `repositories/`, `services/`, `controllers/`, `schemas/`, `routes/`), mandated real MongoDB Atlas isolation (`eventra_dev` vs. `eventra_test` instead of in-memory DBs), and specified rotating `httpOnly` refresh tokens with reuse detection.
- **Real-World Concurrency & Domain Rules:** Required first-request atomic priority for simultaneous seat bookings, standardized all pricing on Indian Rupees (`₹` / `en-IN`), identified the contradiction between event deletion and user refund history—leading to `POST /api/events/:id/cancel` with non-destructive booking preservation—and designed the 3-state refund workflow with single-action batch processing (`POST /api/events/:id/process-refunds`).
- **Visual Identity, Portal Separation & UI Polish:** Created and supplied the Light (`Parchment`) / Dark (`Void`) color system, typography hierarchy, and Eventra brand mark; added the public Landing Showcase (`/`) as the entry point; enforced clean role separation hiding attendee `/events` and `/bookings` routes from admins; and identified UI bugs during manual testing (modal horizontal scrollbars, admin nav ordering, and close/sign-out control animations).
- **TDD Verification & Quality Gatekeeping:** Enforced `Red -> Green -> Refactor` commits feature-by-feature (`162` passing tests across `13` files with `96.78%` line coverage), manually validated Vitest execution timings across unit vs. cloud Atlas suites, and ran `seed:admin` and `seed:events` end-to-end against live data.

---

## My AI Usage

### AI Tools Used
- **Antigravity (Gemini):** Primary coding & architecture partner across all phases — backend TDD (`RED -> GREEN -> REFACTOR`), API design, React + Tailwind v4 frontend implementation, bug triage, and verification.
- **Gemini in Browser:** Visual review and interactive UI polish passes across Light/Dark theme contrast, animations, modal responsiveness, and layout spacing.

### Concrete Examples in This Project
1. **Strict TDD Backend Modules & Concurrency Verification:** Before implementing `reserveEventSeats` and `cancelConfirmedBooking`, failing Vitest + Supertest integration tests (`bookings.api.test.js`) were generated and run against MongoDB Atlas `eventra_test` to prove concurrent buyer races (`Promise.all`) result in one `201`, one `409`, and zero negative seat counts, plus atomic rollback compensation if booking persistence fails.
2. **Production Domain Modeling & Edge-Case Hardening:** Used Antigravity during architectural reviews to differentiate unsafe hard-deletion (`DELETE /api/events/:id` blocked with `409` if confirmed bookings exist) from admin cancellation (`POST /api/events/:id/cancel` cascade), add immutable INR `eventSnapshot` fallbacks, implement 3-state refund settlement (`not_applicable`, `pending`, `processed`), and separate attendee (`/events`, `/bookings`) vs. admin (`/admin`) portals.
3. **Frontend Design System & Iterative UI Polish:** Built the Parchment/Void design tokens, custom SVG brand mark (`BrandLogo.jsx`), animated hero ticket specimen, single-flight 401 refresh queue (`client.js`), and iteratively refined typography weights, top-center countdown toasts, `.ticket-divider` modal scroll containment, and Admin Dashboard ledger counts so cancelled events are always visible on load.

### Workflow Reflection
Working strictly in `Red -> Green -> Refactor` cycles with dependency-injected services meant AI output stayed grounded against real MongoDB Atlas constraints instead of optimistic mocks. AI substantially accelerated schema scaffolding, repetitive test permutations, and Tailwind component composition, while human review remained essential for catching subtle UX issues (such as the Admin Dashboard hiding cancelled metrics behind `includePast`, modal horizontal scrollbars caused by edge-notch pseudo-elements, and typography weight balance) and enforcing strict environment/secret boundaries before every commit.

---

## License & Disclaimer

This project (**Eventra**) was built specifically for the **Incubyte Technical Recruitment Process (TDD Kata: Event Ticket Booking System)** using **Node.js, Express 5, MongoDB Atlas, Mongoose, Zod, Vitest, React 19, Vite, Tailwind CSS v4, and Framer Motion**.

- **License:** Distributed under the **ISC** license (as configured in `backend/package.json`) for assessment review and educational demonstration.
- **Disclaimer:** All sample events, demo admin credentials, and INR refund states (`not_applicable`, `pending`, `processed`) are simulated for technical evaluation only; no live payment gateway is connected. All brand/framework names belong to their respective owners.
