import { AlertCircle, ArrowRight, ChevronLeft, ChevronRight, RefreshCw, Ticket } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookingCard } from '../components/bookings/BookingCard.jsx';
import { CancelBookingModal } from '../components/bookings/CancelBookingModal.jsx';
import { PageShell } from '../components/layout/PageShell.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { SkeletonCard } from '../components/ui/SkeletonCard.jsx';
import { useBookings } from '../hooks/useBookings.js';
import { BOOKING_STATUS } from '../utils/constants.js';
import { formatINR } from '../utils/formatters.js';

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
      <div className="space-y-8">
        <section className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <Badge tone="accent" dot>
              PERSONAL LEDGER // PASSES & REFUNDS
            </Badge>
            <h1 className="mt-3 font-display text-[clamp(2rem,4vw,3.1rem)] font-extrabold leading-[1.06] tracking-tight text-ink">
              My Bookings & Passes
            </h1>
            <p className="mt-2.5 max-w-xl text-sm sm:text-base text-secondary leading-relaxed">
              Review every reserved ticket stub with locked INR totals, monitor organizer refund
              settlements, and cancel eligible passes before showtime.
            </p>
          </div>

          <aside className="ticket-surface rounded-md p-4 sm:p-5 lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between border-b border-rule pb-2.5">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">
                PASS SUMMARY LEDGER
              </span>
              <Link
                to="/events"
                className="inline-flex items-center gap-1 font-mono text-xs font-semibold uppercase tracking-wider text-accent hover:underline cursor-pointer"
              >
                <span>Browse Events</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4 font-mono">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">Active Passes</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-success">
                  {summary.confirmedCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">Cancelled</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-ink">
                  {summary.cancelledCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">Pending Refunds</p>
                <p className="mt-0.5 text-lg sm:text-xl font-bold tabular-nums text-warning">
                  {formatINR(summary.pendingRefundAmountInr)}
                </p>
                <p className="text-[10px] text-muted tabular-nums">
                  {summary.pendingRefundCount} pass{summary.pendingRefundCount === 1 ? '' : 'es'}
                </p>
              </div>
            </div>
          </aside>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-4">
          <div
            role="tablist"
            aria-label="Filter bookings by status"
            className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-rule bg-surface p-1"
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
                    'inline-flex items-center gap-2 rounded-sm px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer',
                    'focus-visible:outline-2 focus-visible:outline-accent',
                    isActive
                      ? 'bg-accent text-accent-ink'
                      : 'text-secondary hover:bg-subtle hover:text-ink',
                  ].join(' ')}
                >
                  <span>{tab.label}</span>
                  <span
                    className={[
                      'font-mono text-[11px] tabular-nums',
                      isActive ? 'text-accent-ink/85' : 'text-muted',
                    ].join(' ')}
                  >
                    {tabCounts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="font-mono text-[11px] uppercase tracking-wider text-muted tabular-nums">
            {isLoading
              ? 'SYNCING LEDGER...'
              : `${filteredBookings.length} ${filteredBookings.length === 1 ? 'STUB' : 'STUBS'} SHOWN`}
          </span>
        </div>

        {fetchError ? (
          <div
            role="alert"
            className="ticket-surface rounded-md border-danger/45 bg-danger-soft p-6 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div>
                <h2 className="font-semibold text-ink">Unable to load your bookings</h2>
                <p className="mt-1 text-sm text-secondary">{fetchError}</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={refetch}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : isLoading ? (
          <div className="space-y-4">
            <SkeletonCard variant="booking" count={4} />
          </div>
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={Ticket}
            code="PASSES // 00"
            title="No ticket passes issued yet"
            description="Your reserved passes will appear here once you book tickets for an upcoming event."
            action={
              <Link
                to="/events"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition-colors cursor-pointer"
              >
                <span>Discover Upcoming Events</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
        ) : filteredBookings.length === 0 ? (
          <EmptyState
            icon={Ticket}
            code="FILTER // 00"
            title={`No ${activeTab} passes in this view`}
            description="Switch back to All Passes to inspect the full booking ledger."
            action={
              <Button variant="secondary" onClick={() => setActiveTab('all')}>
                Show All Passes
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            <section aria-label="Booked ticket stubs" className="space-y-4">
              {filteredBookings.map((booking, index) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  index={index}
                  onRequestCancel={(target) => setBookingToCancel(target)}
                />
              ))}
            </section>

            {pagination && pagination.totalPages > 1 && (
              <nav
                aria-label="Bookings pagination"
                className="ticket-surface rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <span className="font-mono text-xs text-secondary tabular-nums">
                  Page {pagination.page} of {pagination.totalPages} · {pagination.total} total
                  bookings
                </span>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Previous</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((prev) => Math.min(pagination.totalPages, prev + 1))}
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

