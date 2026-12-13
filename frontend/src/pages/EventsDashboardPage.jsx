import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CalendarX,
  LayoutGrid,
  RefreshCw,
  Rows2,
  X,
} from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { eventsApi } from '../api/events.api.js';
import { BookTicketModal } from '../components/events/BookTicketModal.jsx';
import { EventCard } from '../components/events/EventCard.jsx';
import { EventFilters } from '../components/events/EventFilters.jsx';
import { PageShell } from '../components/layout/PageShell.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { SkeletonCard } from '../components/ui/SkeletonCard.jsx';
import { useEvents } from '../hooks/useEvents.js';
import { formatINR } from '../utils/formatters.js';

const TICKET_EASE = [0.22, 1, 0.36, 1];
const STAMP_EASE = [0.16, 1, 0.3, 1];

export default function EventsDashboardPage() {
  const {
    events,
    filters,
    activeFilterCount,
    hasActiveFilters,
    filterError,
    isLoading,
    fetchError,
    updateFilter,
    clearFilters,
    refetch,
    patchEventInList,
  } = useEvents();

  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);

  const [selectedEvent, setSelectedEvent] = useState(null);
  const [gridDensity, setGridDensity] = useState('gallery'); // 'gallery' (3-col) | 'wide' (2-col)

  // Live seat inventory & starting INR floor derived strictly from current schedule
  const openSeatsTally = useMemo(
    () => events.reduce((total, event) => total + Number(event.seatsAvailable ?? 0), 0),
    [events]
  );

  const startingPriceInr = useMemo(() => {
    const prices = events
      .map((event) => Number(event.ticketPrice))
      .filter((price) => Number.isFinite(price) && price >= 0);

    if (prices.length === 0) return null;
    return Math.min(...prices);
  }, [events]);

  const handleBookingSuccess = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const handleConflictRefresh = useCallback(
    async (eventId) => {
      await refetch();
      try {
        const data = await eventsApi.getEventById(eventId);
        if (data?.event) {
          patchEventInList(data.event);
          setSelectedEvent((current) => (current?.id === eventId ? data.event : current));
        }
      } catch {
        // Ignore silent modal sync errors if event was deleted or unavailable
      }
    },
    [refetch, patchEventInList]
  );

  const gridClasses =
    gridDensity === 'wide'
      ? 'grid gap-6 md:grid-cols-2'
      : 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <PageShell>
      <div className="space-y-8">
        {/* TOP ROW: Breathable Open-Canvas Masthead + Ruled 3-Column Box-Office Snapshot */}
        <section className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
          {/* Left (7/12): Editorial Typographic Header Directly on Parchment/Void Canvas */}
          <motion.div
            initial={instant ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: instant ? 0 : 0.32, ease: TICKET_EASE }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              <span>UPCOMING SCHEDULE · BOX OFFICE LEDGER</span>
            </div>

            <h1 className="mt-3.5 font-display text-[clamp(2.1rem,4vw,3.2rem)] font-bold leading-[1.04] tracking-tight text-ink">
              Live Events &amp; Seat Ledger
            </h1>

            <p className="mt-3 max-w-2xl text-sm sm:text-[15px] text-secondary leading-relaxed">
              Browse upcoming concerts, conferences, workshops, and performances sorted by start
              time. Every pass locks face value in Indian Rupees (₹ INR).
            </p>
          </motion.div>

          {/* Right (5/12): Crisp Printed Snapshot Slip with Ruled Metric Alignment */}
          <motion.aside
            initial={instant ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: instant ? 0 : 0.36,
              delay: instant ? 0 : 0.04,
              ease: STAMP_EASE,
            }}
            aria-label="Live box office snapshot"
            className="ticket-surface rounded-md overflow-hidden lg:col-span-5"
          >
            {/* Slip Header Strip */}
            <div className="flex items-center justify-between gap-3 border-b border-rule bg-subtle/40 px-5 py-3">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isLoading ? 'bg-accent animate-pulse' : 'bg-success'
                  }`}
                  aria-hidden="true"
                />
                LIVE SNAPSHOT
              </span>

              <Link
                to="/bookings"
                className="group inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-accent hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-xs"
              >
                <span>My Passes</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>

            {/* Vertically Ruled 3-Column Telemetry Strip */}
            <div className="grid grid-cols-3 divide-x divide-rule font-mono">
              <div className="px-4 py-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Shows</p>
                <p className="mt-2 text-2xl font-bold tabular-nums leading-none text-ink">
                  {events.length}
                </p>
                <p className="mt-1.5 text-[10px] uppercase tracking-wider text-muted">Listed</p>
              </div>

              <div className="px-4 py-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Open Seats</p>
                <p
                  className={`mt-2 text-2xl font-bold tabular-nums leading-none ${
                    openSeatsTally > 0 ? 'text-success' : 'text-ink'
                  }`}
                >
                  {openSeatsTally.toLocaleString('en-IN')}
                </p>
                <p className="mt-1.5 text-[10px] uppercase tracking-wider text-muted">Available</p>
              </div>

              <div className="px-4 py-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">From</p>
                <p className="mt-2 text-lg sm:text-xl font-bold tabular-nums leading-none text-ink">
                  {startingPriceInr !== null ? formatINR(startingPriceInr) : '—'}
                </p>
                <p className="mt-1.5 text-[10px] uppercase tracking-wider text-muted">INR Face</p>
              </div>
            </div>
          </motion.aside>
        </section>

        {/* FILTER DECK: Preserves full EventFilters props & validation cleanly */}
        <EventFilters
          filters={filters}
          activeFilterCount={activeFilterCount}
          hasActiveFilters={hasActiveFilters}
          filterError={filterError}
          onFilterChange={updateFilter}
          onClearFilters={clearFilters}
          totalResults={events.length}
          isLoading={isLoading}
        />

        {/* INTEGRATED EDITORIAL PROGRAMME RAIL: Status, Active Filter Chip, Density Switch & Sync */}
        <div className="border-b border-rule pb-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span
              aria-live="polite"
              className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted tabular-nums"
            >
              {isLoading
                ? 'SYNCING PROGRAMME...'
                : `PROGRAMME // ${events.length} ${events.length === 1 ? 'SHOW' : 'SHOWS'} IN VIEW`}
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 rounded-xs border border-rule bg-surface px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent hover:border-accent transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                <span>
                  {activeFilterCount} {activeFilterCount === 1 ? 'Filter' : 'Filters'} Active
                </span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-4">
            {/* Desktop Layout Density Switcher (Gallery 3-Col vs Broadsheet 2-Col) */}
            <div
              role="group"
              aria-label="Schedule layout density"
              className="hidden sm:inline-flex items-center rounded-xs border border-rule bg-surface p-0.5"
            >
              <button
                type="button"
                onClick={() => setGridDensity('gallery')}
                aria-pressed={gridDensity === 'gallery'}
                title="3-column gallery view"
                className={`inline-flex items-center gap-1.5 rounded-xs px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  gridDensity === 'gallery'
                    ? 'bg-subtle text-ink font-semibold'
                    : 'text-muted hover:text-ink'
                }`}
              >
                <LayoutGrid className="h-3 w-3" aria-hidden="true" />
                <span>3-Col</span>
              </button>

              <button
                type="button"
                onClick={() => setGridDensity('wide')}
                aria-pressed={gridDensity === 'wide'}
                title="2-column wide view"
                className={`inline-flex items-center gap-1.5 rounded-xs px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  gridDensity === 'wide'
                    ? 'bg-subtle text-ink font-semibold'
                    : 'text-muted hover:text-ink'
                }`}
              >
                <Rows2 className="h-3 w-3" aria-hidden="true" />
                <span>2-Col</span>
              </button>
            </div>

            {/* Quiet Ledger Sync Trigger */}
            <button
              type="button"
              onClick={refetch}
              disabled={isLoading}
              aria-label="Refresh upcoming events schedule"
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

        {/* SCHEDULE CONTENT AREA */}
        {fetchError ? (
          <div
            role="alert"
            className="ticket-surface rounded-md border-l-2 border-l-danger p-6 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div>
                <h2 className="font-semibold text-ink">Unable to load upcoming events</h2>
                <p className="mt-1 text-sm text-secondary">{fetchError}</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={refetch} className="cursor-pointer">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : isLoading ? (
          <div className={gridClasses}>
            <SkeletonCard variant="event" count={6} />
          </div>
        ) : events.length === 0 && hasActiveFilters ? (
          <EmptyState
            icon={CalendarX}
            code="SEARCH // 00"
            title="No events match your filters"
            description="Try widening your INR price range, clearing dates, or searching a broader name or venue."
            action={
              <Button variant="secondary" onClick={clearFilters} className="cursor-pointer">
                Reset All Filters
              </Button>
            }
          />
        ) : events.length === 0 ? (
          /* PROPORTIONED BOX-OFFICE NOTICE STUB (Replaces bare stretched dashed box) */
          <motion.section
            initial={instant ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: instant ? 0 : 0.34, ease: STAMP_EASE }}
            aria-label="No upcoming events scheduled"
            className="py-5 sm:py-8 flex justify-center"
          >
            <div className="ticket-surface w-full max-w-2xl rounded-md overflow-hidden">
              {/* Top Registration Header */}
              <div className="flex items-center justify-between border-b border-rule bg-subtle/40 px-6 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                <span>SCHEDULE // 00 LISTED</span>
                <span>SETTLEMENT · INR (₹)</span>
              </div>

              {/* Clean Typographic Notice Body */}
              <div className="px-6 sm:px-10 py-10 sm:py-12 text-center">
                <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-rule bg-canvas text-accent">
                  <CalendarX className="h-5 w-5" aria-hidden="true" />
                </div>

                <h2 className="mt-5 font-display text-2xl sm:text-[1.7rem] font-bold tracking-tight text-ink">
                  No upcoming events published yet
                </h2>

                <p className="mx-auto mt-2.5 max-w-md text-sm sm:text-[15px] text-secondary leading-relaxed">
                  New concerts, workshops, and performances are added to the box-office schedule
                  regularly. Refresh the ledger or check your existing passes.
                </p>
              </div>

              {/* Perforated Stub Action Strip */}
              <div className="ticket-divider bg-subtle/45 px-6 sm:px-10 py-5 flex flex-wrap items-center justify-between gap-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={refetch}
                  className="cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Check for New Shows</span>
                </Button>

                <Link
                  to="/bookings"
                  className="group inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-accent hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-xs"
                >
                  <span>View My Passes</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          </motion.section>
        ) : (
          <motion.section
            initial={instant ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: instant ? 0 : 0.24, ease: TICKET_EASE }}
            aria-label="Upcoming events list"
            className={gridClasses}
          >
            {events.map((event, index) => (
              <EventCard
                key={event.id}
                event={event}
                index={index}
                onBookClick={(clickedEvent) => setSelectedEvent(clickedEvent)}
              />
            ))}
          </motion.section>
        )}
      </div>

      <BookTicketModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onSuccess={handleBookingSuccess}
        onConflictRefresh={handleConflictRefresh}
      />
    </PageShell>
  );
}