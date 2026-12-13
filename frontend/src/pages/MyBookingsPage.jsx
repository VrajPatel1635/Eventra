import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Ticket,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookingCard } from '../components/bookings/BookingCard.jsx';
import { CancelBookingModal } from '../components/bookings/CancelBookingModal.jsx';
import { PageShell } from '../components/layout/PageShell.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { SkeletonCard } from '../components/ui/SkeletonCard.jsx';
import { useBookings } from '../hooks/useBookings.js';
import { BOOKING_STATUS } from '../utils/constants.js';
import { formatINR } from '../utils/formatters.js';

const TICKET_EASE = [0.22, 1, 0.36, 1];
const STAMP_EASE = [0.16, 1, 0.3, 1];

const STATUS_TABS = [
  { id: 'all', label: 'All Passes' },
  { id: BOOKING_STATUS.CONFIRMED, label: 'Confirmed' },
  { id: BOOKING_STATUS.CANCELLED, label: 'Cancelled' },
];

export default function MyBookingsPage() {
  const {
    bookings,
    pagination,
    page,
    setPage,
    summary,
    isLoading,
    fetchError,
    refetch,
    cancelBooking,
  } = useBookings();

  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);

  const [activeTab, setActiveTab] = useState('all');
  const [bookingToCancel, setBookingToCancel] = useState(null);

  const filteredBookings = useMemo(() => {
    if (activeTab === 'all') return bookings;
    return bookings.filter((booking) => booking.status === activeTab);
  }, [bookings, activeTab]);

  const tabCounts = useMemo(
    () => ({
      all: summary.totalCount,
      [BOOKING_STATUS.CONFIRMED]: summary.confirmedCount,
      [BOOKING_STATUS.CANCELLED]: summary.cancelledCount,
    }),
    [summary]
  );

  return (
    <PageShell>
      <div className="space-y-9">
        {/* TOP ROW: Open Canvas Editorial Masthead + Tactile Printed Summary Slip */}
        <section className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
          {/* Left: Breathable Typographic Header Directly on Canvas */}
          <motion.div
            initial={instant ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: instant ? 0 : 0.32, ease: TICKET_EASE }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              <span>PERSONAL LEDGER · PASSES &amp; REFUNDS</span>
            </div>

            <h1 className="mt-3.5 font-display text-[clamp(2.1rem,4vw,3.15rem)] font-bold leading-[1.04] tracking-tight text-ink">
              My Bookings &amp; Passes
            </h1>

            <p className="mt-3 max-w-lg text-sm sm:text-[15px] text-secondary leading-relaxed">
              Review every reserved ticket stub with locked INR totals, monitor organizer refund
              settlements, and cancel eligible passes before showtime.
            </p>
          </motion.div>

          {/* Right: Crisp Printed Summary Slip with Ruled 3-Column Alignment */}
          <motion.aside
            initial={instant ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: instant ? 0 : 0.36, delay: instant ? 0 : 0.04, ease: STAMP_EASE }}
            aria-label="Pass summary ledger"
            className="ticket-surface rounded-md overflow-hidden lg:col-span-6"
          >
            {/* Slip Header Strip */}
            <div className="flex items-center justify-between gap-3 border-b border-rule bg-subtle/40 px-5 py-3">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                PASS SUMMARY LEDGER
              </span>
              <Link
                to="/events"
                className="group inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-accent hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-xs"
              >
                <span>Browse Events</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>

            {/* Vertically Aligned 3-Column Metric Row */}
            <div className="grid grid-cols-3 divide-x divide-rule font-mono">
              <div className="px-4 sm:px-5 py-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Active Passes</p>
                <p className="mt-2 text-2xl font-bold tabular-nums leading-none text-success">
                  {summary.confirmedCount}
                </p>
                <p className="mt-1.5 text-[10px] uppercase tracking-wider text-muted">
                  Confirmed
                </p>
              </div>

              <div className="px-4 sm:px-5 py-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Cancelled</p>
                <p className="mt-2 text-2xl font-bold tabular-nums leading-none text-ink">
                  {summary.cancelledCount}
                </p>
                <p className="mt-1.5 text-[10px] uppercase tracking-wider text-muted">
                  Voided
                </p>
              </div>

              <div className="px-4 sm:px-5 py-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Pending Refunds</p>
                <p className="mt-2 text-xl sm:text-2xl font-bold tabular-nums leading-none text-warning">
                  {formatINR(summary.pendingRefundAmountInr)}
                </p>
                <p className="mt-1.5 text-[10px] uppercase tracking-wider text-muted tabular-nums">
                  {summary.pendingRefundCount} pass{summary.pendingRefundCount === 1 ? '' : 'es'}
                </p>
              </div>
            </div>
          </motion.aside>
        </section>

        {/* INTEGRATED EDITORIAL TAB RAIL (Single Clean Hairline — No Clunky Pill Box) */}
        <div className="border-b border-rule flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filter bookings by status"
            className="flex items-center gap-6 sm:gap-8 -mb-px overflow-x-auto"
          >
            {STATUS_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={[
                    'relative inline-flex items-center gap-2 pb-3.5 text-sm transition-colors cursor-pointer whitespace-nowrap',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas rounded-xs',
                    isActive
                      ? 'font-semibold text-ink'
                      : 'font-medium text-secondary hover:text-ink',
                  ].join(' ')}
                >
                  <span>{tab.label}</span>
                  <span
                    className={[
                      'font-mono text-[11px] tabular-nums transition-colors',
                      isActive ? 'text-accent font-semibold' : 'text-muted',
                    ].join(' ')}
                  >
                    {tabCounts[tab.id]}
                  </span>

                  {isActive && (
                    <motion.span
                      layoutId="my-bookings-active-tab"
                      transition={{ duration: instant ? 0 : 0.22, ease: TICKET_EASE }}
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-accent"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 pb-3">
            <span
              aria-live="polite"
              className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted tabular-nums"
            >
              {isLoading
                ? 'SYNCING LEDGER...'
                : `${filteredBookings.length} ${
                    filteredBookings.length === 1 ? 'STUB' : 'STUBS'
                  } SHOWN`}
            </span>

            <button
              type="button"
              onClick={refetch}
              disabled={isLoading}
              aria-label="Refresh bookings ledger"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-secondary hover:text-ink transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas rounded-xs"
            >
              <RefreshCw
                className={`h-3 w-3 text-accent ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* LEDGER CONTENT AREA */}
        {fetchError ? (
          <div
            role="alert"
            className="ticket-surface rounded-md border-l-2 border-l-danger p-6 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div>
                <h2 className="font-semibold text-ink">Unable to load your bookings</h2>
                <p className="mt-1 text-sm text-secondary">{fetchError}</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={refetch} className="cursor-pointer">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : isLoading ? (
          <div className="space-y-4">
            <SkeletonCard variant="booking" count={4} />
          </div>
        ) : bookings.length === 0 ? (
          /* SERENE, PROPORTIONED TICKET-STUB EMPTY FOLIO (Resting Cleanly on Open Canvas) */
          <motion.section
            initial={instant ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: instant ? 0 : 0.34, ease: STAMP_EASE }}
            aria-label="No bookings yet"
            className="py-6 sm:py-10 flex justify-center"
          >
            <div className="ticket-surface w-full max-w-2xl rounded-md overflow-hidden">
              {/* Subtle Top Registration Bar */}
              <div className="flex items-center justify-between border-b border-rule bg-subtle/40 px-6 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                <span>PASSES // 00 ISSUED</span>
                <span>SETTLEMENT · INR (₹)</span>
              </div>

              {/* Clean Typographic Centerpiece */}
              <div className="px-6 sm:px-10 py-10 sm:py-12 text-center">
                <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-rule bg-canvas text-accent">
                  <Ticket className="h-5 w-5" aria-hidden="true" />
                </div>

                <h2 className="mt-5 font-display text-2xl sm:text-[1.7rem] font-bold tracking-tight text-ink">
                  No ticket passes issued yet
                </h2>

                <p className="mx-auto mt-2.5 max-w-md text-sm sm:text-[15px] text-secondary leading-relaxed">
                  Your reserved passes will appear here as printed stubs with price-locked INR
                  totals once you book an upcoming event.
                </p>
              </div>

              {/* Perforated Stub Footer with Primary Action */}
              <div className="ticket-divider bg-subtle/45 px-6 sm:px-10 py-5 flex flex-wrap items-center justify-between gap-4">
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                  BOX OFFICE OPEN · INSTANT CONFIRMATION
                </span>

                <Link
                  to="/events"
                  className="group inline-flex h-10 items-center justify-center gap-2 rounded-md bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                >
                  <span>Discover Upcoming Events</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          </motion.section>
        ) : filteredBookings.length === 0 ? (
          <EmptyState
            icon={Ticket}
            code="FILTER // 00"
            title={`No ${activeTab} passes in this view`}
            description="Switch back to All Passes to inspect the full booking ledger."
            action={
              <Button
                variant="secondary"
                onClick={() => setActiveTab('all')}
                className="cursor-pointer"
              >
                Show All Passes
              </Button>
            }
          />
        ) : (
          <div className="space-y-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.section
                key={`${activeTab}-${page}`}
                initial={instant ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={instant ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: instant ? 0 : 0.2, ease: TICKET_EASE }}
                aria-label="Booked ticket stubs"
                className="space-y-4"
              >
                {filteredBookings.map((booking, index) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    index={index}
                    onRequestCancel={(target) => setBookingToCancel(target)}
                  />
                ))}
              </motion.section>
            </AnimatePresence>

            {pagination && pagination.totalPages > 1 && (
              <nav
                aria-label="Bookings pagination"
                className="ticket-surface rounded-md px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <span className="font-mono text-xs text-secondary tabular-nums">
                  Page <strong className="text-ink">{pagination.page}</strong> of{' '}
                  <strong className="text-ink">{pagination.totalPages}</strong> ·{' '}
                  {pagination.total} total bookings
                </span>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    className="cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Previous</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((prev) => Math.min(pagination.totalPages, prev + 1))}
                    className="cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </nav>
            )}
          </div>
        )}
      </div>

      <CancelBookingModal
        booking={bookingToCancel}
        onConfirmCancel={cancelBooking}
        onClose={() => setBookingToCancel(null)}
      />
    </PageShell>
  );
}