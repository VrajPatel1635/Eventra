import { MotionConfig } from 'framer-motion';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthTopBar } from './components/auth/AuthChrome.jsx';
import { GuestOnlyRoute, ProtectedRoute } from './components/layout/ProtectedRoute.jsx';
import { Badge } from './components/ui/Badge.jsx';
import { SkeletonCard } from './components/ui/SkeletonCard.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ThemeProvider, useTheme } from './context/ThemeContext.jsx';
import { getDefaultRouteForRole } from './utils/validators.js';

const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const EventsDashboardPage = lazy(() => import('./pages/EventsDashboardPage.jsx'));
const MyBookingsPage = lazy(() => import('./pages/MyBookingsPage.jsx'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage.jsx'));

const TOAST_DURATION_MS = 3000;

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

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={getDefaultRouteForRole(user?.role)} replace />;
}

function NotFoundPage() {
  const { isAuthenticated, user } = useAuth();
  const homeTarget = isAuthenticated ? getDefaultRouteForRole(user?.role) : '/login';

  return (
    <div className="min-h-screen bg-canvas text-ink px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-10">
        <AuthTopBar routeStamp="ERROR // 404" />

        <main className="ticket-surface max-w-2xl rounded-md overflow-hidden">
          <div className="p-6 sm:p-8">
            <Badge tone="danger">ERROR // 404</Badge>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-ink">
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
              to={homeTarget}
              className="font-mono text-xs font-semibold uppercase tracking-wider text-accent hover:underline cursor-pointer"
            >
              {isAuthenticated ? 'Return to Dashboard →' : 'Go to Sign In →'}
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
        position="top-center"
        theme={theme}
        duration={TOAST_DURATION_MS}
        style={{ '--toast-duration': `${TOAST_DURATION_MS}ms` }}
        toastOptions={{
          duration: TOAST_DURATION_MS,
          classNames: {
            toast:
              '!bg-surface !text-ink !border !border-rule !shadow-md font-sans !rounded-md !pb-4',
            title: '!font-semibold !text-ink',
            description: '!text-secondary',
          },
        }}
      />

      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route element={<GuestOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/events" element={<EventsDashboardPage />} />
            <Route path="/bookings" element={<MyBookingsPage />} />
          </Route>

          <Route element={<ProtectedRoute requireAdmin />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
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
