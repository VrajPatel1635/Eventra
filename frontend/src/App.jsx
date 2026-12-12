import { MotionConfig } from 'framer-motion';
import { Moon, Sun, Ticket } from 'lucide-react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { GuestOnlyRoute, ProtectedRoute } from './components/layout/ProtectedRoute.jsx';
import { Badge } from './components/ui/Badge.jsx';
import { Button } from './components/ui/Button.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ThemeProvider, useTheme } from './context/ThemeContext.jsx';

function RoutePlaceholder({ code, title, description, badgeTone = 'accent' }) {
  const { isDark, toggleTheme } = useTheme();
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <div className="min-h-screen bg-canvas text-ink px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-accent text-accent-ink">
              <Ticket className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-lg font-extrabold tracking-tight leading-none">
                EVENTRA
              </p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted">
                LIVE EVENT BOX OFFICE
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated && (
              <Badge tone="neutral">
                {user?.name} · {user?.role}
              </Badge>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={toggleTheme}
              aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  Light
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  Dark
                </>
              )}
            </Button>
            {isAuthenticated && (
              <Button variant="ghost" size="sm" onClick={logout}>
                Sign out
              </Button>
            )}
          </div>
        </header>

        <main className="mt-10 grid gap-6 lg:grid-cols-12">
          <section className="ticket-surface rounded-md lg:col-span-7 overflow-hidden">
            <div className="p-6 sm:p-8">
              <Badge tone={badgeTone}>{code}</Badge>
              <h1 className="mt-4 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-ink">
                {title}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-secondary leading-relaxed">
                {description}
              </p>
            </div>

            <div className="ticket-divider px-6 sm:px-8 py-4 bg-subtle/50 flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-xs text-muted uppercase tracking-wider">
                Design System Ready // Feature 5.1
              </span>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/login"
                  className="font-mono text-xs font-semibold text-accent hover:underline cursor-pointer"
                >
                  /login
                </Link>
                <span className="text-rule">/</span>
                <Link
                  to="/register"
                  className="font-mono text-xs font-semibold text-accent hover:underline cursor-pointer"
                >
                  /register
                </Link>
                <span className="text-rule">/</span>
                <Link
                  to="/events"
                  className="font-mono text-xs font-semibold text-accent hover:underline cursor-pointer"
                >
                  /events
                </Link>
              </div>
            </div>
          </section>

          <aside className="ticket-surface rounded-md p-6 lg:col-span-5 flex flex-col justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">
                SYSTEM TELEMETRY
              </p>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-rule pb-2">
                  <dt className="text-secondary">Currency</dt>
                  <dd className="font-mono font-semibold tabular-nums text-ink">INR (₹ en-IN)</dd>
                </div>
                <div className="flex items-center justify-between border-b border-rule pb-2">
                  <dt className="text-secondary">Session State</dt>
                  <dd className="font-mono font-semibold text-ink">
                    {isAuthenticated ? 'AUTHENTICATED' : 'GUEST'}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-secondary">Surface Theme</dt>
                  <dd className="font-mono font-semibold uppercase text-ink">{themeLabel(isDark)}</dd>
                </div>
              </dl>
            </div>
            <p className="font-mono text-[11px] text-muted">
              Upcoming features 5.2–5.5 mount full auth, discovery, booking, and admin modules onto
              these guarded routes.
            </p>
          </aside>
        </main>
      </div>
    </div>
  );
}

const themeLabel = (isDark) => (isDark ? 'DARK // VOID' : 'LIGHT // PARCHMENT');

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

      <Routes>
        <Route path="/" element={<Navigate to="/events" replace />} />

        <Route element={<GuestOnlyRoute />}>
          <Route
            path="/login"
            element={
              <RoutePlaceholder
                code="FEATURE 5.2 // NEXT"
                title="Box Office Sign In"
                description="Sign-in experience with rotating httpOnly refresh session and validation is scheduled next in Feature 5.2."
              />
            }
          />
          <Route
            path="/register"
            element={
              <RoutePlaceholder
                code="FEATURE 5.2 // NEXT"
                title="Create Attendee Pass"
                description="Account registration flow and editorial onboarding screen are scheduled next in Feature 5.2."
              />
            }
          />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route
            path="/events"
            element={
              <RoutePlaceholder
                code="FEATURE 5.3 // QUEUED"
                title="Events Discovery Ledger"
                description="Upcoming ticket listings, INR price range search, and interactive booking modal arrive in Feature 5.3."
              />
            }
          />
          <Route
            path="/bookings"
            element={
              <RoutePlaceholder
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
              <RoutePlaceholder
                code="FEATURE 5.5 // QUEUED"
                title="Admin Box Office Console"
                description="Event creation, seat additions, attendee rosters, and INR refund processing arrive in Feature 5.5."
              />
            }
          />
        </Route>

        <Route
          path="*"
          element={
            <RoutePlaceholder
              code="ERROR // 404"
              badgeTone="danger"
              title="Ticket Stub Not Found"
              description="The route you requested does not match an active box-office section."
            />
          }
        />
      </Routes>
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
