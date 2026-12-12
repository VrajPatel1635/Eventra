import { AlertCircle, ArrowRight, CalendarX, RefreshCw } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { eventsApi } from '../api/events.api.js';
import { BookTicketModal } from '../components/events/BookTicketModal.jsx';
import { EventCard } from '../components/events/EventCard.jsx';
import { EventFilters } from '../components/events/EventFilters.jsx';
import { PageShell } from '../components/layout/PageShell.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { SkeletonCard } from '../components/ui/SkeletonCard.jsx';
import { useEvents } from '../hooks/useEvents.js';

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

  const [selectedEvent, setSelectedEvent] = useState(null);

  const openSeatsTally = useMemo(
    () => events.reduce((total, event) => total + Number(event.seatsAvailable ?? 0), 0),
    [events]
  );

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

  return (
    <PageShell>
      <div className="space-y-8">
        <section className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <Badge tone="accent" dot>
              UPCOMING SCHEDULE // BOX OFFICE LEDGER
            </Badge>
            <h1 className="mt-3 font-display text-[clamp(2rem,4vw,3.1rem)] font-extrabold leading-[1.06] tracking-tight text-ink">
              Live Events & Seat Ledger
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm sm:text-base text-secondary leading-relaxed">
              Browse upcoming concerts, conferences, workshops, and performances sorted by start
              time. Every pass locks face value in Indian Rupees (₹ INR).
            </p>
          </div>

          <aside className="ticket-surface rounded-md p-4 sm:p-5 lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between border-b border-rule pb-2.5">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">
                LIVE SNAPSHOT
              </span>
              <Link
                to="/bookings"
                className="inline-flex items-center gap-1 font-mono text-xs font-semibold uppercase tracking-wider text-accent hover:underline cursor-pointer"
              >
                <span>My Passes</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 font-mono">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">Shows Listed</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-ink">{events.length}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">Open Seats</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-ink">{openSeatsTally}</p>
              </div>
            </div>
          </aside>
        </section>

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

        {fetchError ? (
          <div
            role="alert"
            className="ticket-surface rounded-md border-danger/45 bg-danger-soft p-6 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div>
                <h2 className="font-semibold text-ink">Unable to load upcoming events</h2>
                <p className="mt-1 text-sm text-secondary">{fetchError}</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={refetch}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <SkeletonCard variant="event" count={6} />
          </div>
        ) : events.length === 0 ? (
          <EmptyState
            icon={CalendarX}
            code={hasActiveFilters ? 'SEARCH // 00' : 'SCHEDULE // 00'}
            title={hasActiveFilters ? 'No events match your filters' : 'No upcoming events yet'}
            description={
              hasActiveFilters
                ? 'Try widening your INR price range, clearing dates, or searching a broader name or venue.'
                : 'Check back soon—new box-office schedules are published regularly.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Reset All Filters
                </Button>
              ) : null
            }
          />
        ) : (
          <section aria-label="Upcoming events list" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event, index) => (
              <EventCard
                key={event.id}
                event={event}
                index={index}
                onBookClick={(clickedEvent) => setSelectedEvent(clickedEvent)}
              />
            ))}
          </section>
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

