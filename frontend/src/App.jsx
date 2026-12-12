import { MotionConfig } from 'framer-motion';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthTopBar } from './components/auth/AuthChrome.jsx';
import { PageShell } from './components/layout/PageShell.jsx';
import { GuestOnlyRoute, ProtectedRoute } from './components/layout/ProtectedRoute.jsx';
import { Badge } from './components/ui/Badge.jsx';
import { SkeletonCard } from './components/ui/SkeletonCard.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider, useTheme } from './context/ThemeContext.jsx';

const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const EventsDashboardPage = lazy(() => import('./pages/EventsDashboardPage.jsx'));

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading page"
      className="min-h-screen bg-canvas px-4 py-10 sm:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-12 w-56 rounded-md bg-subtle animate-pulse" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard variant="event" count={3} />
        </div>
      </div>
    </div>
  );
}

function AuthenticatedPlaceholder({ code, title, description }) {
  return (
    <PageShell>
      <section className="ticket-surface max-w-2xl rounded-md overflow-hidden">
        <div className="p-6 sm:p-8">
          <Badge tone="accent">{code}</Badge>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-ink">
            {title}
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-secondary leading-relaxed">
            {description}
          </p>
        </div>

        <div className="ticket-divider bg-subtle/50 px-6 sm:px-8 py-4 flex items-center justify-between gap-3">
          <span className="font-mono text-xs uppercase tracking-wider text-muted">
            NAVBAR & TOKENS ACTIVE
          </span>
          <Link
            to="/events"
            className="font-mono text-xs font-semibold uppercase tracking-wider text-accent hover:underline cursor-pointer"
          >
            Back to Events →
          </Link>
        </div>
      </section>
    </PageShell>
  );
}

function NotFoundPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-10">
        <AuthTopBar routeStamp="ERROR // 404" />

        <main className="ticket-surface max-w-2xl rounded-md overflow-hidden">
          <div className="p-6 sm:p-8">
            <Badge tone="danger">ERROR // 404</Badge>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-ink">
              Ticket Stub Not Found
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-secondary leading-relaxed">
              The route you requested does not match an active box-office section.
            </p>
          </div>

          <div className="ticket-divider bg-subtle/50 px-6 sm:px-8 py-4 flex items-center justify-between gap-3">
            <span className="font-mono text-xs uppercase tracking-wider text-muted">
              EVENTRA // ROUTING
            </span>
            <Link
              to="/events"
              className="font-mono text-xs font-semibold uppercase tracking-wider text-accent hover:underline cursor-pointer"
            >
              Return to Schedule →
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { theme } = useTheme();

  return (
    <>
      <Toaster
        position="top-right"
        theme={theme}
        toastOptions={{
          classNames: {
            toast: '!bg-surface !text-ink !border !border-rule !shadow-md font-sans',
            title: '!font-semibold !text-ink',
            description: '!text-secondary',
          },
        }}
      />

      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={<Navigate to="/events" replace />} />

          <Route element={<GuestOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/events" element={<EventsDashboardPage />} />
            <Route
              path="/bookings"
              element={
                <AuthenticatedPlaceholder
                  code="FEATURE 5.4 // QUEUED"
                  title="My Bookings & Passes"
                  description="Personal booking stubs, INR totals, refund state tracking, and atomic cancellations arrive in Feature 5.4."
                />
              }
            />
          </Route>

          <Route element={<ProtectedRoute requireAdmin />}>
            <Route
              path="/admin"
              element={
                <AuthenticatedPlaceholder
                  code="FEATURE 5.5 // QUEUED"
                  title="Admin Box Office Console"
                  description="Event creation, seat additions, attendee rosters, and INR refund processing arrive in Feature 5.5."
                />
              }
            />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
