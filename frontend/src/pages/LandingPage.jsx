import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Shield, Ticket } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { TicketBarcode } from '../components/auth/AuthChrome.jsx';
import { SpecimenTicketShowcase } from '../components/landing/SpecimenTicketShowcase.jsx';
import { BrandLogo } from '../components/layout/BrandLogo.jsx';
import { SignOutButton } from '../components/layout/SignOutButton.jsx';
import { ThemeToggle } from '../components/layout/ThemeToggle.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSmoothScroll } from '../hooks/useSmoothScroll.js';
import { EVENT_CATEGORY_OPTIONS } from '../utils/constants.js';
import { getDefaultRouteForRole } from '../utils/validators.js';

const TICKET_EASE = [0.22, 1, 0.36, 1];
const STAMP_EASE = [0.16, 1, 0.3, 1];

const HERO_INVARIANTS = [
  {
    code: '01',
    label: 'Atomic Seat Lock',
    note: 'Zero oversells under concurrent demand',
  },
  {
    code: '02',
    label: 'Locked ₹ INR',
    note: 'Immutable face-value receipt snapshots',
  },
  {
    code: '03',
    label: '3-State Refunds',
    note: 'Pre-start cancel & settlement tracking',
  },
];

const LEDGER_STEPS = [
  {
    index: '01',
    tag: 'DISCOVERY // DEBOUNCED SEARCH',
    badge: 'QUERY ENGINE',
    title: 'Multi-filter schedule discovery',
    detail:
      'Filter upcoming events across title, venue, category, date bounds, and INR ₹ price brackets with 300ms debounced queries and stale-request cancellation.',
  },
  {
    index: '02',
    tag: 'RESERVATION // ATOMIC LOCK',
    badge: 'CONCURRENCY',
    title: 'Concurrency-safe seat locks',
    detail:
      'Whole-ticket reservations execute atomically against live seat inventory so simultaneous buyers never oversell capacity, with automatic rollback on failure.',
  },
  {
    index: '03',
    tag: 'LEDGER // IMMUTABLE SNAPSHOT',
    badge: 'PRICE LOCK',
    title: 'Price-locked INR receipts',
    detail:
      'Every pass snapshots the event venue, date, and unit ₹ INR face value at booking time—completely unaffected by later price edits or event deletion.',
  },
  {
    index: '04',
    tag: 'SETTLEMENT // 3-STATE REFUNDS',
    badge: 'AUDIT TRAIL',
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

const NAV_LINKS = [
  { num: '01', href: '#specimen', label: 'Specimen' },
  { num: '02', href: '#ledger', label: 'Ledger Flow' },
  { num: '03', href: '#roles', label: 'Box Office' },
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

  const { user, isAuthenticated, isInitializing, isAdmin, logout } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);

  // Subtle top ink-rule reading progress bar synced to Lenis / native page scroll
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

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
      {/* STICKY EDITORIAL MASTHEAD (Solid surface — zero blur, with hairline scroll progress rule) */}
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

              <span aria-hidden="true" className="hidden lg:block h-5 w-px bg-rule" />

              <nav aria-label="Landing sections" className="hidden lg:flex items-center gap-6">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="group inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-secondary hover:text-ink transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-xs"
                  >
                    <span className="text-muted group-hover:text-accent transition-colors tabular-nums">
                      {item.num}
                    </span>
                    <span>{item.label}</span>
                  </a>
                ))}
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
                    <span>{isAdmin ? 'Open Admin Console' : 'Open Dashboard'}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  {!isAdmin && (
                    <Link
                      to="/bookings"
                      className={`${linkButtonClass('secondary', 'sm')} hidden sm:inline-flex`}
                    >
                      <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>My Bookings</span>
                    </Link>
                  )}
                  <SignOutButton
                    size="sm"
                    label="Sign Out"
                    labelClassName="hidden sm:inline"
                    iconClassName="h-3.5 w-3.5"
                    loading={isSigningOut}
                    onClick={handleSignOut}
                  />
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

        {/* Hairline Scroll Progress Rule */}
        {!instant && (
          <motion.div
            aria-hidden="true"
            style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
            className="h-[2px] w-full bg-accent"
          />
        )}
      </header>

      <main className="flex-1">
        {/* HERO BROADSHEET: Open-Canvas Asymmetric 7/5 Composition */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            {/* Left 7 Cols: Editorial Headline, Actions & Ruled 3-Column Invariant Ledger */}
            <motion.div
              initial={instant ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: instant ? 0 : 0.36, ease: TICKET_EASE }}
              className="lg:col-span-7 space-y-6"
            >
              {/* Quiet Editorial Mono Kicker */}
              <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
                <span className="inline-flex items-center gap-2 text-ink">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                  INR BOX OFFICE &amp; TICKET LEDGER
                </span>
                <span aria-hidden="true" className="text-rule">
                  /
                </span>
                <span className="tabular-nums">CURATED LIVE EXPERIENCES</span>
              </div>

              <h1 className="font-display text-[clamp(2.55rem,5.4vw,4.35rem)] font-extrabold leading-[1.01] tracking-tight text-ink">
                Lock live seats.
                <br />
                <span className="text-accent">Own the price.</span>
              </h1>

              <p className="max-w-xl text-[15px] sm:text-lg text-secondary leading-relaxed">
                Discover upcoming live shows, reserve exact seat counts atomically, and keep every
                booking backed by immutable ₹ INR receipts and clear refund tracking.
              </p>

              {/* Primary & Secondary Box-Office Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isInitializing ? (
                  <div
                    aria-hidden="true"
                    className="h-11 w-56 rounded-md border border-rule bg-subtle motion-safe:animate-pulse"
                  />
                ) : isAuthenticated ? (
                  <>
                    <Link
                      to={dashboardRoute}
                      className={`${linkButtonClass('primary', 'lg')} group`}
                    >
                      <span>{isAdmin ? 'Open Admin Console' : 'Open Dashboard'}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                    {!isAdmin && (
                      <Link to="/bookings" className={linkButtonClass('secondary', 'lg')}>
                        <Ticket className="h-4 w-4" aria-hidden="true" />
                        <span>My Bookings</span>
                      </Link>
                    )}
                    <SignOutButton
                      size="lg"
                      label="Sign Out"
                      loading={isSigningOut}
                      onClick={handleSignOut}
                    />
                  </>
                ) : (
                  <>
                    <Link to="/register" className={`${linkButtonClass('primary', 'lg')} group`}>
                      <span>Create Pass</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                    <Link to="/login" className={linkButtonClass('secondary', 'lg')}>
                      Sign In to Box Office
                    </Link>
                  </>
                )}
              </div>

              {/* Ruled 3-Column Swiss Invariant Strip (Replaces flat dot-separated line) */}
              <dl className="grid grid-cols-1 sm:grid-cols-3 border-t border-rule pt-5 gap-4 sm:gap-0 sm:divide-x sm:divide-rule">
                {HERO_INVARIANTS.map((item, idx) => (
                  <div
                    key={item.code}
                    className={idx > 0 ? 'sm:pl-5' : 'sm:pr-4'}
                  >
                    <dt className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink">
                      <span className="text-accent tabular-nums">{item.code}</span>
                      <span>{item.label}</span>
                    </dt>
                    <dd className="mt-1 text-xs leading-relaxed text-secondary">{item.note}</dd>
                  </div>
                ))}
              </dl>
            </motion.div>

            {/* Right 5 Cols: Interactive Specimen Ticket Showcase */}
            <motion.div
              initial={instant ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: instant ? 0 : 0.42,
                delay: instant ? 0 : 0.06,
                ease: STAMP_EASE,
              }}
              className="lg:col-span-5"
            >
              <SpecimenTicketShowcase />
            </motion.div>
          </div>
        </section>

        {/* PRINTED PROGRAMME CATEGORY STRIP */}
        <section
          aria-label="Supported box-office categories and rules"
          className="border-y border-rule bg-subtle/50 py-3.5"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11px] uppercase tracking-[0.14em]">
              {EVENT_CATEGORY_OPTIONS.map((category, index) => (
                <span key={category.value} className="inline-flex items-center gap-1.5">
                  <span className="text-[10px] text-muted tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="font-semibold text-ink">{category.label}</span>
                </span>
              ))}
            </div>

            <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-accent tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              NO OVERSELLING · PRE-START CANCEL
            </span>
          </div>
        </section>

        {/* ARCHITECTURE SECTION (#ledger): Sticky Spec Rail + Swiss Technical Ledger */}
        <section id="ledger" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Sticky Left Rail (4 Cols): Headline + Compact System Invariants Slip */}
            <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start space-y-6">
              <div className="space-y-3.5">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                  <span>02 · LEDGER ARCHITECTURE</span>
                </div>

                <h2 className="font-display text-3xl sm:text-[2.35rem] font-bold leading-[1.06] tracking-tight text-ink">
                  Built like a ledger, not a lottery.
                </h2>

                <p className="text-sm sm:text-[15px] text-secondary leading-relaxed">
                  Every seat decrement, snapshot receipt, and refund state transition runs against
                  real database invariants rather than optimistic guesswork.
                </p>
              </div>
            </div>

            {/* Right Ledger Rows (8 Cols): Oversized Tabular Numerals & Hairline Spec Rows */}
            <div className="lg:col-span-8 border-t border-rule">
              {LEDGER_STEPS.map((item, idx) => (
                <motion.div
                  key={item.index}
                  initial={instant ? false : { opacity: 0, y: 8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: instant ? 0 : 0.3,
                    delay: instant ? 0 : idx * 0.04,
                    ease: TICKET_EASE,
                  }}
                  className="group relative grid gap-4 border-b border-rule py-7 sm:grid-cols-12 sm:items-start transition-colors hover:bg-subtle/35 sm:px-4 -mx-0 sm:-mx-4 rounded-xs"
                >
                  {/* Step Index & Tag */}
                  <div className="sm:col-span-4 flex sm:flex-col items-baseline sm:items-start justify-between gap-2">
                    <span className="font-mono text-2xl sm:text-3xl font-bold leading-none text-accent tabular-nums">
                      {item.index}
                    </span>
                    <div className="sm:mt-2 space-y-1 text-right sm:text-left">
                      <span className="inline-block rounded-xs border border-rule bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink">
                        {item.badge}
                      </span>
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                        {item.tag}
                      </p>
                    </div>
                  </div>

                  {/* Step Title & Explanation */}
                  <div className="sm:col-span-8 space-y-2">
                    <h3 className="font-display text-xl sm:text-[1.35rem] font-bold tracking-tight text-ink">
                      {item.title}
                    </h3>
                    <p className="text-sm sm:text-[15px] text-secondary leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* DUAL BOX-OFFICE DESKS (#roles): Editorial Section Header + Contrasted Numbered Folios */}
        <section id="roles" className="border-t border-rule bg-subtle/30 py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
            {/* Editorial Section Header */}
            <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                  <span>03 · TWO DESKS · ONE CONTINUOUS LEDGER</span>
                </div>
                <h2 className="mt-3 font-display text-3xl sm:text-[2.35rem] font-bold leading-[1.06] tracking-tight text-ink">
                  Built for the crowd—and the box office.
                </h2>
              </div>
              <p className="lg:col-span-5 text-sm sm:text-[15px] text-secondary leading-relaxed lg:text-right">
                Dedicated role-guarded interfaces for attendees holding INR passes and organizers
                orchestrating inventory, rosters, and refund settlements.
              </p>
            </div>

            {/* Contrasted 6/6 Printed Desk Folios */}
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Desk 01: Attendee Pass Desk */}
              <article className="ticket-surface rounded-md overflow-hidden lg:col-span-6 flex flex-col justify-between">
                <div>
                  {/* Desk Registration Header Strip */}
                  <div className="flex items-center justify-between gap-2 border-b border-rule bg-subtle/45 px-6 sm:px-8 py-3">
                    <div className="flex items-center gap-2.5">
                      <Badge tone="success" dot>
                        ROLE // ATTENDEE
                      </Badge>
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                        DESK 01
                      </span>
                    </div>
                    <Ticket className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
                  </div>

                  <div className="p-6 sm:p-8 space-y-5">
                    <div>
                      <h3 className="font-display text-2xl font-bold tracking-tight text-ink">
                        Attendee Pass Desk
                      </h3>
                      <p className="mt-1.5 text-sm text-secondary leading-relaxed">
                        Designed for fast show discovery, transparent INR totals, and stress-free
                        pass management.
                      </p>
                    </div>

                    {/* Numbered Swiss Capability Manifest (Replaces repetitive circular checks) */}
                    <ol className="divide-y divide-rule/80 border-t border-rule text-sm text-ink">
                      {ATTENDEE_CAPABILITIES.map((line, index) => (
                        <li key={line} className="flex items-start gap-3.5 py-3">
                          <span className="font-mono text-[11px] font-bold text-success tabular-nums pt-0.5 shrink-0">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <span className="leading-snug">{line}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>

                {/* Perforated Stub Action Bar */}
                <div className="ticket-divider bg-subtle/45 px-6 sm:px-8 py-4 flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                    PUBLIC SCHEDULE &amp; PASSES
                  </span>
                  {isAuthenticated && isAdmin ? (
                    <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
                      ATTENDEE ACCESS ONLY
                    </span>
                  ) : (
                    <Link
                      to={isAuthenticated ? '/events' : '/register'}
                      className="group inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-accent hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-xs"
                    >
                      <span>{isAuthenticated ? 'Browse Events' : 'Create Pass'}</span>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  )}
                </div>
              </article>

              {/* Desk 02: Box-Office Control Console (Intentional accent top-rule & guard strip) */}
              <article className="ticket-surface rounded-md overflow-hidden border-t-2 border-t-accent lg:col-span-6 flex flex-col justify-between">
                <div>
                  {/* Console Registration Header Strip */}
                  <div className="flex items-center justify-between gap-2 border-b border-rule bg-subtle/45 px-6 sm:px-8 py-3">
                    <div className="flex items-center gap-2.5">
                      <Badge tone="accent" dot>
                        ROLE // ORGANIZER ADMIN
                      </Badge>
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                        DESK 02
                      </span>
                    </div>
                    <Shield className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
                  </div>

                  <div className="p-6 sm:p-8 space-y-5">
                    <div>
                      <h3 className="font-display text-2xl font-bold tracking-tight text-ink">
                        Box-Office Control Console
                      </h3>
                      <p className="mt-1.5 text-sm text-secondary leading-relaxed">
                        Full operational control for event inventory, safe cancellation cascades,
                        and INR refund settlements.
                      </p>
                    </div>

                    {/* Numbered Swiss Capability Manifest */}
                    <ol className="divide-y divide-rule/80 border-t border-rule text-sm text-ink">
                      {ORGANIZER_CAPABILITIES.map((line, index) => (
                        <li key={line} className="flex items-start gap-3.5 py-3">
                          <span className="font-mono text-[11px] font-bold text-accent tabular-nums pt-0.5 shrink-0">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <span className="leading-snug">{line}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>

                {/* Perforated Stub Action Bar */}
                <div className="ticket-divider bg-subtle/45 px-6 sm:px-8 py-4 flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                    409 GUARD · BATCH REFUND SETTLEMENT
                  </span>
                  <Link
                    to={isAuthenticated ? dashboardRoute : '/login'}
                    className="group inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-accent hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-xs"
                  >
                    <span>
                      {isAuthenticated
                        ? isAdmin
                          ? 'Open Admin Console'
                          : 'Open Dashboard'
                        : 'Admin Sign In'}
                    </span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* CLOSING MASTER ADMISSION TICKET: Crop-Marked Broadsheet Finale */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="relative p-2.5 sm:p-3.5">
            {/* Lithographic Print Registration Crop Marks */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 h-3.5 w-3.5 border-t border-l border-field/65"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 h-3.5 w-3.5 border-t border-r border-field/65"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 h-3.5 w-3.5 border-b border-l border-field/65"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 right-0 h-3.5 w-3.5 border-b border-r border-field/65"
            />

            <div className="ticket-surface rounded-md overflow-hidden">
              {/* Top Admission Band */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-subtle/45 px-6 sm:px-10 py-3 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                <span className="inline-flex items-center gap-2 text-accent">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                  DOORS OPEN // ENTRY LEDGER
                </span>
                <span className="tabular-nums">EVENTRA · SEASON 26 · INR (₹)</span>
              </div>

              {/* Asymmetric 8/4 Body Split */}
              <div className="grid lg:grid-cols-12">
                {/* Left 8 Cols: Closing Display Callout & Actions */}
                <div className="lg:col-span-8 p-6 sm:p-10 space-y-5">
                  <h2 className="font-display text-3xl sm:text-4xl font-extrabold leading-[1.04] tracking-tight text-ink">
                    Ready for opening doors?
                  </h2>
                  <p className="max-w-xl text-sm sm:text-base text-secondary leading-relaxed">
                    Issue an attendee pass in seconds or sign in to inspect upcoming live schedules
                    and manage reserved tickets.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {isAuthenticated ? (
                      <>
                        <Link
                          to={dashboardRoute}
                          className={`${linkButtonClass('primary', 'lg')} group`}
                        >
                          <span>{isAdmin ? 'Open Admin Console' : 'Open Dashboard'}</span>
                          <ArrowRight
                            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </Link>
                        {isAdmin ? (
                          <SignOutButton
                            size="lg"
                            label="Sign Out"
                            loading={isSigningOut}
                            onClick={handleSignOut}
                          />
                        ) : (
                          <Link to="/bookings" className={linkButtonClass('secondary', 'lg')}>
                            <span>My Bookings</span>
                          </Link>
                        )}
                      </>
                    ) : (
                      <>
                        <Link
                          to="/register"
                          className={`${linkButtonClass('primary', 'lg')} group`}
                        >
                          <span>Create Pass</span>
                          <ArrowRight
                            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </Link>
                        <Link to="/login" className={linkButtonClass('secondary', 'lg')}>
                          <span>Sign In</span>
                        </Link>
                      </>
                    )}
                  </div>
                </div>

                {/* Right 4 Cols: Printed Counter Verification Stub */}
                <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-rule bg-subtle/35 p-6 sm:p-8 flex flex-col justify-between gap-4 font-mono">
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2 border-b border-rule/80 pb-2.5">
                      <span className="text-[10px] uppercase tracking-[0.14em] text-muted">
                        ADMISSION
                      </span>
                      <span className="font-semibold text-success">INSTANT ACCESS</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-b border-rule/80 pb-2.5">
                      <span className="text-[10px] uppercase tracking-[0.14em] text-muted">
                        SETTLEMENT
                      </span>
                      <span className="font-semibold text-ink tabular-nums">INR (₹) LOCKED</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] uppercase tracking-[0.14em] text-muted">
                        REFUND AUDIT
                      </span>
                      <span className="font-semibold text-ink">3-STATE LEDGER</span>
                    </div>
                  </div>

                  <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
                    ADMIT ONE · VERIFIED BOX OFFICE
                  </p>
                </div>
              </div>

              {/* Perforated Tear-Off Barcode Footer */}
              <div className="ticket-divider bg-subtle/45 px-6 sm:px-10 py-4">
                <TicketBarcode serial="EVENTRA-BOX-OFFICE-2026" />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ARCHITECTURAL FOOTER COLOPHON */}
      <footer className="border-t border-rule bg-surface py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to="/"
                aria-label="Eventra home"
                className="inline-flex items-center rounded-md cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <BrandLogo />
              </Link>
              <span aria-hidden="true" className="hidden sm:block h-4 w-px bg-rule" />
              <p className="text-xs text-secondary">
                Tactile box-office scheduling, atomic seat locks, and ₹ INR pass ledgers.
              </p>
            </div>

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-5 font-mono text-xs uppercase tracking-[0.14em]"
            >
              {isAuthenticated ? (
                isAdmin ? (
                  <>
                    <Link
                      to={dashboardRoute}
                      className="text-secondary hover:text-ink transition-colors cursor-pointer"
                    >
                      Open Admin Console
                    </Link>
                    <SignOutButton
                      size="sm"
                      label="Sign Out"
                      iconClassName="h-3.5 w-3.5"
                      loading={isSigningOut}
                      onClick={handleSignOut}
                    />
                  </>
                ) : (
                  <>
                    <Link
                      to={dashboardRoute}
                      className="text-secondary hover:text-ink transition-colors cursor-pointer"
                    >
                      Dashboard
                    </Link>
                    <Link
                      to="/events"
                      className="text-secondary hover:text-ink transition-colors cursor-pointer"
                    >
                      Schedule
                    </Link>
                    <Link
                      to="/bookings"
                      className="text-secondary hover:text-ink transition-colors cursor-pointer"
                    >
                      My Bookings
                    </Link>
                  </>
                )
              ) : (
                <>
                  <Link
                    to="/login"
                    className="text-secondary hover:text-ink transition-colors cursor-pointer"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="text-secondary hover:text-ink transition-colors cursor-pointer"
                  >
                    Register
                  </Link>
                  <Link
                    to="/events"
                    className="text-secondary hover:text-ink transition-colors cursor-pointer"
                  >
                    Events
                  </Link>
                </>
              )}
            </nav>
          </div>

          <div className="border-t border-rule pt-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            <p>EVENTRA // LIVE EVENT BOX OFFICE &amp; PASS LEDGER · INR (₹)</p>
            <span className="tabular-nums">ATOMIC INVENTORY · PRE-START CANCEL</span>
          </div>
        </div>
      </footer>
    </div>
  );
}