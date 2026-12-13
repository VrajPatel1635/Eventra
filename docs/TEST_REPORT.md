# Eventra — Test & Build Verification Report

- **Date:** 2026-12-13
- **Backend Test Environment:** Node.js ESM (`Vitest v5.1.2`, `@vitest/coverage-v8`, `Supertest v7.3.2`) connected to MongoDB Atlas (`MONGO_DATABASE_URL_TEST` / `eventra_test` for integration tests; repository-injected mocks via `vi.fn()` for unit tests)
- **Frontend Verification:** `ESLint v10.15.0` (`npm run lint`) and `Vite v8.4.2` production build (`npm run build`)

---

## 1. Summary

| Area | Command | Scope | Result | Timing |
| --- | --- | --- | --- | --- |
| Backend Tests & Coverage | `npm.cmd run test:coverage` | `13` test files (`162` tests) | **13 passed / 162 passed (0 skipped)** | `149.12s` (`2m38s` total) |
| Backend Coverage (V8) | `npm.cmd run test:coverage` | `backend/src/**/*.js` (excl. `server.js`, `scripts/**`) | **96.78% Lines · 100% Funcs · 96.14% Stmts · 86.52% Branch** | — |
| Backend Dev Seed Script | `npm.cmd run seed:events` | `backend/src/scripts/seedEvents.js` against `eventra_dev` | **Run 1:** `9 created, 0 unchanged` · **Run 2:** `0 created, 9 unchanged` | `11s` (Run 2) |
| Frontend Lint & Build | `npm.cmd run lint` + `npm.cmd run build` | `frontend/src` (`3072` modules transformed) | **0 ESLint errors/warnings · clean Vite `dist/` build** | `3.56s` build (`45s` total) |
| Automated Frontend Tests | — | Deferred per `docs/IMPLEMENTATION_PLAN.md` Phase 5 | **Not added (`0` test files)** | — |

---

## 2. Backend Suite Breakdown (`13 Files · 162 Tests Passed`)

### Integration Suites (MongoDB Atlas `eventra_test` + Supertest)

| Test File | Tests | Result | Duration | Verified Capabilities |
| --- | ---: | --- | ---: | --- |
| `tests/integration/health.test.js` | 5 | Passed | `8066ms` | `/api/health` (`200` connected & `503` disconnected), `404` unknown route, Helmet headers, CORS origin allow/reject (`403`) |
| `tests/integration/auth.api.test.js` | 16 | Passed | `28508ms` | User registration + forced `user` role, duplicate email `409`, login (`passwordHash` check + generic `401`), Bearer `/auth/me`, rotating `httpOnly` refresh cookie + replay family revocation, logout, idempotent `seedAdmin` |
| `tests/integration/events.api.test.js` | 21 | Passed | `55197ms` | Admin create (`201`) + uppercase `eventCode` `409`, upcoming list & `?includePast=true` RBAC, `/search` regex-safe + filters before `/:id`, partial/full `PUT`, `add-seats`, `409` delete guard, `POST /:id/cancel` cascade, optional pagination (`?page=&limit=`), `GET /:id/bookings` & `POST /:id/process-refunds` |
| `tests/integration/bookings.api.test.js` | 9 | Passed | `24258ms` | Atomic seat booking (`201`) + INR `eventSnapshot` price lock, validation `400`, past event `400` / insufficient seats `409`, concurrent race prevention (`1` `201`, `1` `409`), `GET /bookings/me` snapshot fallback + pagination, owner-only `cancel` & concurrent double-cancel `409` |
| **Subtotal (Integration)** | **51** | **51 Passed** | — | — |

### Unit Suites (Mocked Repositories & Pure Helpers)

| Test File | Tests | Result | Duration | Verified Capabilities |
| --- | ---: | --- | ---: | --- |
| `tests/unit/auth.service.test.js` | 16 | Passed | `1152ms` | Password hashing, session token issuance, refresh rotation, family revocation |
| `tests/unit/seedAdmin.test.js` | 4 | Passed | `500ms` | Admin creation, idempotency, missing env errors, non-admin email collision guard |
| `tests/unit/errors.test.js` | 10 | Passed | `187ms` | `AppError` hierarchy status mapping and central error normalization |
| `tests/unit/auth.middleware.test.js` | 10 | Passed | `295ms` | Bearer token parsing, expired/invalid rejection, `requireRole` RBAC |
| `tests/unit/event.service.test.js` | 26 | Passed | `49ms` | Event DTO, range guards, conflict handling, update/delete/cancel service rules |
| `tests/unit/booking.service.test.js` | 20 | Passed | `41ms` | Booking rollback compensation, snapshot invariants, cancellation, refund summary & processing |
| `tests/unit/utils.test.js` | 12 | Passed | `47ms` | JWT helpers, SHA-256 token hashing, cookie options, regex escaping, pagination utils |
| `tests/unit/env.test.js` | 10 | Passed | `25ms` | Strict Zod validation of env vars, distinct DB URLs, CORS origins, secret checks |
| `tests/unit/seedEvents.test.js` | 3 | Passed | `15ms` | Indian sample event schema compliance, UI state coverage, idempotent creation/skip counts |
| **Subtotal (Unit)** | **111** | **111 Passed** | — | — |

---

## 3. Backend V8 Code Coverage (`backend/coverage/coverage-summary.json`)

Coverage excludes `src/server.js` and `src/scripts/**` per `backend/vitest.config.js`.

| File / Module | Statements | Branch | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| **All Files (`808` lines)** | **96.14%** (`823/856`) | **86.52%** (`578/668`) | **100%** (`165/165`) | **96.78%** (`782/808`) |
| `src/app.js` | 100% | 100% | 100% | 100% |
| `src/config/db.js` | 82.35% | 76.92% | 100% | 82.35% |
| `src/config/env.js` | 94.33% | 88.63% | 100% | 95.74% |
| `src/constants/bookingStatus.js` | 100% | 100% | 100% | 100% |
| `src/constants/eventCategories.js` | 100% | 100% | 100% | 100% |
| `src/constants/eventStatus.js` | 100% | 100% | 100% | 100% |
| `src/constants/roles.js` | 100% | 100% | 100% | 100% |
| `src/controllers/auth.js` | 100% | 100% | 100% | 100% |
| `src/controllers/booking.js` | 100% | 57.14% | 100% | 100% |
| `src/controllers/event.js` | 100% | 55.55% | 100% | 100% |
| `src/errors/AppError.js` | 100% | 95% | 100% | 100% |
| `src/middlewares/auth.middleware.js` | 100% | 100% | 100% | 100% |
| `src/middlewares/error.middleware.js` | 97.22% | 79.59% | 100% | 97.05% |
| `src/middlewares/rateLimit.middleware.js` | 100% | 100% | 100% | 100% |
| `src/middlewares/role.middleware.js` | 90% | 83.33% | 100% | 90% |
| `src/middlewares/validate.middleware.js` | 100% | 100% | 100% | 100% |
| `src/models/booking.js` | 100% | 100% | 100% | 100% |
| `src/models/event.js` | 100% | 100% | 100% | 100% |
| `src/models/refreshToken.js` | 100% | 100% | 100% | 100% |
| `src/models/user.js` | 100% | 100% | 100% | 100% |
| `src/repositories/auth.repository.js` | 100% | 100% | 100% | 100% |
| `src/repositories/booking.repository.js` | 100% | 80% | 100% | 100% |
| `src/repositories/event.repository.js` | 98.24% | 92.72% | 100% | 100% |
| `src/routes/auth.js` | 100% | 100% | 100% | 100% |
| `src/routes/booking.js` | 100% | 100% | 100% | 100% |
| `src/routes/event.js` | 100% | 100% | 100% | 100% |
| `src/schemas/auth.js` | 100% | 100% | 100% | 100% |
| `src/schemas/booking.js` | 100% | 100% | 100% | 100% |
| `src/schemas/event.js` | 85.96% | 84.61% | 100% | 88.67% |
| `src/schemas/pagination.js` | 100% | 85.71% | 100% | 100% |
| `src/services/auth.service.js` | 96.29% | 88.37% | 100% | 96.2% |
| `src/services/booking.service.js` | 99.02% | 86.2% | 100% | 100% |
| `src/services/event.service.js` | 90.9% | 86.02% | 100% | 91.17% |
| `src/utils/cookie.js` | 100% | 100% | 100% | 100% |
| `src/utils/jwt.js` | 96.42% | 90.9% | 100% | 96.29% |
| `src/utils/pagination.js` | 97.22% | 93.1% | 100% | 100% |
| `src/utils/regex.js` | 100% | 100% | 100% | 100% |

---

## 4. Frontend Lint & Build Output

- **`npm.cmd run lint` (`eslint .`):** Exited with code `0` (`0` errors, `0` warnings).
- **`npm.cmd run build` (`vite build`):** Exited with code `0`, transformed `3072` modules and emitted optimized code-split bundles under `frontend/dist/` in `3.56s` (`dist/index.html`, lazy page chunks for `LandingPage`, `LoginPage`, `RegisterPage`, `EventsDashboardPage`, `MyBookingsPage`, and `AdminDashboardPage`).

