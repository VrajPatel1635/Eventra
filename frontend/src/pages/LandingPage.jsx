import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CheckCircle2, LogOut, Shield, Ticket } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { TicketBarcode } from '../components/auth/AuthChrome.jsx';
import { SpecimenTicketShowcase } from '../components/landing/SpecimenTicketShowcase.jsx';
import { BrandLogo } from '../components/layout/BrandLogo.jsx';
import { ThemeToggle } from '../components/layout/ThemeToggle.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSmoothScroll } from '../hooks/useSmoothScroll.js';
import { EVENT_CATEGORY_OPTIONS } from '../utils/constants.js';
import { getDefaultRouteForRole } from '../utils/validators.js';

const TICKET_EASE = [0.22, 1, 0.36, 1];
const STAMP_EASE = [0.16, 1, 0.3, 1];

const LEDGER_STEPS = [
  {
    index: '01',
    tag: 'DISCOVERY // DEBOUNCED SEARCH',
    title: 'Multi-filter schedule discovery',
    detail:
      'Filter upcoming events across title, venue, category, date bounds, and INR ₹ price brackets with 300ms debounced queries and stale-request cancellation.',
  },
  {
    index: '02',
    tag: 'RESERVATION // ATOMIC LOCK',
    title: 'Concurrency-safe seat locks',
    detail:
      'Whole-ticket reservations execute atomically against live seat inventory so simultaneous buyers never oversell capacity, with automatic rollback on failure.',
  },
  {
    index: '03',
    tag: 'LEDGER // IMMUTABLE SNAPSHOT',
    title: 'Price-locked INR receipts',
    detail:
      'Every pass snapshots the event venue, date, and unit ₹ INR face value at booking time—completely unaffected by later price edits or event deletion.',
  },
  {
    index: '04',
    tag: 'SETTLEMENT // 3-STATE REFUNDS',
    title: 'Pre-start cancellation & refund audit',
    detail:
      'Attendees cancel eligible passes before showtime to restore inventory immediately, while paid cancellations and admin cascades track Pending and Processed INR refunds.',
  },
];

const ATTENDEE_CAPABILITIES = [
  'Search upcoming shows by name, venue, category, date, and ₹ INR range',
  'Book whole tickets cleanly with live INR order totals before checkout',
  'Inspect confirmed, cancelled, and deleted-event history in My Bookings',
  'Cancel eligible confirmed passes before showtime with instant seat return',
  'Track 3-state refund settlement status (No Refund Due, Pending, Processed)',
];

const ORGANIZER_CAPABILITIES = [
  'Publish scheduled events with unique uppercase codes and ₹ INR pricing',
  'Edit active listings and increment seat capacity atomically in real time',
  'Toggle historical and cancelled events directly in the Control Ledger',
  'Cancel shows safely with automatic confirmed-booking cascade & INR queue',
  'Audit per-event attendee rosters and settle all pending refunds in one step',
];

const linkButtonClass = (variant = 'primary', size = 'md') => {
  const variants = {
    primary:
      'bg-accent text-accent-ink border border-transparent shadow-xs hover:bg-accent-hover',
    secondary:
      'bg-surface text-ink border border-field shadow-xs hover:bg-subtle hover:border-ink/50',
    ghost: 'bg-transparent text-secondary border border-transparent hover:bg-subtle hover:text-ink',
  };
  const sizes = {
    sm: 'h-8 px-3 text-xs gap-1.5',
    md: 'h-10 px-4 text-sm gap-2',
    lg: 'h-11 px-5 text-sm gap-2',
  };
  return [
    'inline-flex items-center justify-center rounded-md font-semibold tracking-tight whitespace-nowrap cursor-pointer',
    'transition-[background-color,border-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
    variants[variant],
    sizes[size],
  ].join(' ');
};

export default function LandingPage() {
  useSmoothScroll();

  const { user, isAuthenticated, isInitializing, logout } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);

  const dashboardRoute = getDefaultRouteForRole(user?.role);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logout();
      toast.success('Signed out of Eventra');
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="sticky top-0 z-40 border-b border-rule bg-surface">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-2.5">
            <div className="flex items-center gap-6">
              <Link
                to="/"
                aria-label="Eventra landing page"
                className="inline-flex items-center rounded-md cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <BrandLogo />
              </Link>

              <nav aria-label="Landing sections" className="hidden lg:flex items-center gap-5">
                <a
                  href="#specimen"
                  className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary hover:text-ink transition-colors cursor-pointer"
                >
                  Specimen
                </a>
                <a
                  href="#ledger"
                  className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary hover:text-ink transition-colors cursor-pointer"
                >
                  Ledger Flow
                </a>
                <a
                  href="#roles"
                  className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary hover:text-ink transition-colors cursor-pointer"
                >
                  Box Office
                </a>
              </nav>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <ThemeToggle />

              {isInitializing ? (
                <div
                  aria-hidden="true"
                  className="h-8 w-36 rounded-md border border-rule bg-subtle motion-safe:animate-pulse"
                />
              ) : isAuthenticated ? (
                <>
                  <Link to={dashboardRoute} className={linkButtonClass('primary', 'sm')}>
                    <span>Open Dashboard</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/bookings"
                    className={`${linkButtonClass('secondary', 'sm')} hidden sm:inline-flex`}
                  >
                    <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>My Bookings</span>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={isSigningOut}
                    onClick={handleSignOut}
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Sign Out</span>
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/login" className={linkButtonClass('secondary', 'sm')}>
                    Sign In
                  </Link>
                  <Link to="/register" className={linkButtonClass('primary', 'sm')}>
                    <span>Create Pass</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <motion.div
              initial={instant ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: instant ? 0 : 0.36, ease: TICKET_EASE }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="flex flex-wrap items-center gap-3">
                <Badge tone="accent" dot>
                  INR BOX OFFICE & TICKET LEDGER
                </Badge>
                <span className="font-mono text-[11px] uppercase tracking-widest text-muted tabular-nums">
                  CURATED LIVE EXPERIENCES
                </span>
              </div>

              <h1 className="font-display text-[clamp(2.4rem,5.2vw,4.1rem)] font-bold leading-[1.03] tracking-tight text-ink">
                Lock live seats.
                <br />
                <span className="text-accent">Own the price.</span>
              </h1>

              <p className="max-w-xl text-base sm:text-lg text-secondary leading-relaxed">
                Discover upcoming live shows, reserve exact seat counts atomically, and keep every
                booking backed by immutable ₹ INR receipts and clear refund tracking.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isInitializing ? (
                  <div
                    aria-hidden="true"
                    className="h-11 w-56 rounded-md border border-rule bg-subtle motion-safe:animate-pulse"
                  />
                ) : isAuthenticated ? (
                  <>
                    <Link to={dashboardRoute} className={linkButtonClass('primary', 'lg')}>
                      <span>Open Dashboard</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link to="/bookings" className={linkButtonClass('secondary', 'lg')}>
                      <Ticket className="h-4 w-4" aria-hidden="true" />
                      <span>My Bookings</span>
                    </Link>
                    <Button
                      variant="ghost"
                      size="lg"
                      loading={isSigningOut}
                      onClick={handleSignOut}
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Sign Out</span>
                    </Button>
                  </>
                ) : (
                  <>
                    <Link to="/register" className={linkButtonClass('primary', 'lg')}>
                      <span>Create Pass</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link to="/login" className={linkButtonClass('secondary', 'lg')}>
                      Sign In to Box Office
                    </Link>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-rule pt-5 font-mono text-[11px] uppercase tracking-wider text-muted">
                <span>ATOMIC SEAT LOCKS</span>
                <span aria-hidden="true">·</span>
                <span>EN-IN ₹ INR RECEIPTS</span>
                <span aria-hidden="true">·</span>
                <span>3-STATE REFUND AUDIT</span>
              </div>
            </motion.div>

            <motion.div
              initial={instant ? false : { opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: instant ? 0 : 0.4, delay: instant ? 0 : 0.06, ease: STAMP_EASE }}
              className="lg:col-span-5"
            >
              <SpecimenTicketShowcase />
            </motion.div>
          </div>
        </section>

        <section
          aria-label="Supported box-office categories and rules"
          className="border-y border-rule bg-subtle/50 py-4"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 font-mono text-[11px] font-semibold uppercase tracking-widest text-secondary">
              {EVENT_CATEGORY_OPTIONS.map((category, index) => (
                <span key={category.value} className="inline-flex items-center gap-2 sm:gap-3">
                  {index > 0 && (
                    <span className="text-field" aria-hidden="true">
                      /
                    </span>
                  )}
                  <span className="text-ink">{category.label}</span>
                </span>
              ))}
            </div>

            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-accent tabular-nums">
              NO OVERSELLING · PRE-START CANCEL
            </span>
          </div>
        </section>

        <section id="ledger" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start space-y-4">
              <Badge tone="neutral">ARCHITECTURE // HOW IT WORKS</Badge>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">
                Built like a ledger, not a lottery.
              </h2>
              <p className="text-sm sm:text-base text-secondary leading-relaxed">
                Every seat decrement, snapshot receipt, and refund state transition runs against real
                database invariants rather than optimistic guesswork.
              </p>
            </div>

            <div className="lg:col-span-8 border-t border-rule">
              {LEDGER_STEPS.map((item, idx) => (
                <motion.div
                  key={item.index}
                  initial={instant ? false : { opacity: 0, x: 10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: instant ? 0 : 0.28,
                    delay: instant ? 0 : idx * 0.05,
                    ease: TICKET_EASE,
                  }}
                  className="grid gap-3 border-b border-rule py-6 sm:grid-cols-12 sm:items-start"
                >
                  <div className="sm:col-span-4 space-y-1">
                    <span className="font-mono text-xs font-bold text-accent tabular-nums">
                      STEP {item.index}
                    </span>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-muted">
                      {item.tag}
                    </p>
                  </div>

                  <div className="sm:col-span-8 space-y-1.5">
                    <h3 className="font-display text-xl font-bold tracking-tight text-ink">
                      {item.title}
                    </h3>
                    <p className="text-sm text-secondary leading-relaxed">{item.detail}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section id="roles" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-12">
            <article className="ticket-surface rounded-md overflow-hidden lg:col-span-6 flex flex-col justify-between">
              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="success" dot>
                    ROLE // ATTENDEE
                  </Badge>
                  <Ticket className="h-4 w-4 text-accent" aria-hidden="true" />
                </div>

                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
                    Attendee Pass Desk
                  </h2>
                  <p className="mt-1.5 text-sm text-secondary leading-relaxed">
                    Designed for fast show discovery, transparent INR totals, and stress-free pass
                    management.
                  </p>
                </div>

                <ul className="space-y-2.5 border-t border-rule pt-4 text-sm text-ink">
                  {ATTENDEE_CAPABILITIES.map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-success shrink-0" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="ticket-divider bg-subtle/45 px-6 sm:px-8 py-4 flex items-center justify-between gap-3">
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  PUBLIC SCHEDULE & PASSES
                </span>
                <Link
                  to={isAuthenticated ? '/events' : '/register'}
                  className="font-mono text-xs font-semibold uppercase tracking-wider text-accent hover:underline cursor-pointer"
                >
                  {isAuthenticated ? 'Browse Events →' : 'Create Pass →'}
                </Link>
              </div>
            </article>

            <article className="ticket-surface rounded-md overflow-hidden lg:col-span-6 flex flex-col justify-between">
              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="accent" dot>
                    ROLE // ORGANIZER ADMIN
                  </Badge>
                  <Shield className="h-4 w-4 text-accent" aria-hidden="true" />
                </div>

                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
                    Box-Office Control Console
                  </h2>
                  <p className="mt-1.5 text-sm text-secondary leading-relaxed">
                    Full operational control for event inventory, safe cancellation cascades, and INR
                    refund settlements.
                  </p>
                </div>

                <ul className="space-y-2.5 border-t border-rule pt-4 text-sm text-ink">
                  {ORGANIZER_CAPABILITIES.map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-accent shrink-0" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="ticket-divider bg-subtle/45 px-6 sm:px-8 py-4 flex items-center justify-between gap-3">
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  ROLE-GUARDED CONSOLE
                </span>
                <Link
                  to={isAuthenticated ? dashboardRoute : '/login'}
                  className="font-mono text-xs font-semibold uppercase tracking-wider text-accent hover:underline cursor-pointer"
                >
                  {isAuthenticated ? 'Open Dashboard →' : 'Admin Sign In →'}
                </Link>
              </div>
            </article>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="ticket-surface rounded-md overflow-hidden">
            <div className="p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
                  DOORS OPEN // ENTRY LEDGER
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                  Ready for opening doors?
                </h2>
                <p className="text-sm sm:text-base text-secondary">
                  Issue an attendee pass in seconds or sign in to inspect upcoming live schedules
                  and manage reserved tickets.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {isAuthenticated ? (
                  <>
                    <Link to={dashboardRoute} className={linkButtonClass('primary', 'lg')}>
                      <span>Open Dashboard</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link to="/bookings" className={linkButtonClass('secondary', 'lg')}>
                      <span>My Bookings</span>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link to="/register" className={linkButtonClass('primary', 'lg')}>
                      <span>Create Pass</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link to="/login" className={linkButtonClass('secondary', 'lg')}>
                      <span>Sign In</span>
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="ticket-divider bg-subtle/45 px-6 sm:px-10 py-4">
              <TicketBarcode serial="EVENTRA-BOX-OFFICE-2026" />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule bg-surface py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            EVENTRA // LIVE EVENT BOX OFFICE & PASS LEDGER · INR (₹)
          </p>
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs uppercase tracking-wider">
            {isAuthenticated ? (
              <>
                <Link to={dashboardRoute} className="text-secondary hover:text-ink cursor-pointer">
                  Dashboard
                </Link>
                <Link to="/events" className="text-secondary hover:text-ink cursor-pointer">
                  Schedule
                </Link>
                <Link to="/bookings" className="text-secondary hover:text-ink cursor-pointer">
                  My Bookings
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className="text-secondary hover:text-ink cursor-pointer">
                  Sign In
                </Link>
                <Link to="/register" className="text-secondary hover:text-ink cursor-pointer">
                  Register
                </Link>
                <Link to="/events" className="text-secondary hover:text-ink cursor-pointer">
                  Events
                </Link>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
