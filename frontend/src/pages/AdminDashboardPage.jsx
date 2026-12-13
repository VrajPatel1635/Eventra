import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, CalendarPlus, RefreshCw, Shield } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getApiErrorMessage, isRequestCanceled } from '../api/client.js';
import { eventsApi } from '../api/events.api.js';
import { AddSeatsModal } from '../components/admin/AddSeatsModal.jsx';
import {
  CancelEventConfirmModal,
  DeleteEventConfirmModal,
} from '../components/admin/AdminActionModals.jsx';
import { AdminEventTable } from '../components/admin/AdminEventTable.jsx';
import { EventBookingsModal } from '../components/admin/EventBookingsModal.jsx';
import { EventFormModal } from '../components/admin/EventFormModal.jsx';
import { PageShell } from '../components/layout/PageShell.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { SkeletonCard } from '../components/ui/SkeletonCard.jsx';
import { EVENT_STATUS } from '../utils/constants.js';
import { isEventCancelled } from '../utils/formatters.js';

const TICKET_EASE = [0.22, 1, 0.36, 1];
const STAMP_EASE = [0.16, 1, 0.3, 1];

const LEDGER_VIEWS = [
  { id: 'all', label: 'All Listed' },
  { id: EVENT_STATUS.SCHEDULED, label: 'Scheduled' },
  { id: EVENT_STATUS.CANCELLED, label: 'Cancelled' },
];

export default function AdminDashboardPage() {
  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);

  const [events, setEvents] = useState([]);
  const [statusView, setStatusView] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const [formState, setFormState] = useState({ open: false, event: null });
  const [seatsTarget, setSeatsTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [bookingsTarget, setBookingsTarget] = useState(null);

  const abortControllerRef = useRef(null);
  const requestVersionRef = useRef(0);

  const fetchAdminEvents = useCallback(async () => {
    const version = requestVersionRef.current + 1;
    requestVersionRef.current = version;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setFetchError('');

    try {
      // Fetch the full admin ledger so cancelled counts stay accurate across every tab and filter.
      const data = await eventsApi.listEvents(
        { includePast: true },
        { signal: controller.signal }
      );

      if (requestVersionRef.current !== version) return;
      setEvents(data.events ?? []);
    } catch (error) {
      if (isRequestCanceled(error) || requestVersionRef.current !== version) {
        return;
      }
      setFetchError(getApiErrorMessage(error, 'Failed to load admin event schedule.'));
    } finally {
      if (requestVersionRef.current === version) {
        setIsLoading(false);
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    }
  }, []);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      fetchAdminEvents();
    }, 0);

    return () => {
      window.clearTimeout(timerId);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [fetchAdminEvents]);

  const metrics = useMemo(() => {
    let scheduled = 0;
    let cancelled = 0;
    let openSeats = 0;

    for (const event of events) {
      if (isEventCancelled(event)) {
        cancelled += 1;
      } else {
        scheduled += 1;
        openSeats += Number(event.seatsAvailable ?? 0);
      }
    }

    return {
      listed: events.length,
      scheduled,
      cancelled,
      openSeats,
    };
  }, [events]);

  const viewCounts = useMemo(
    () => ({
      all: metrics.listed,
      [EVENT_STATUS.SCHEDULED]: metrics.scheduled,
      [EVENT_STATUS.CANCELLED]: metrics.cancelled,
    }),
    [metrics]
  );

  const visibleEvents = useMemo(() => {
    if (statusView === 'all') return events;
    if (statusView === EVENT_STATUS.CANCELLED) {
      return events.filter((event) => isEventCancelled(event));
    }
    return events.filter((event) => !isEventCancelled(event));
  }, [events, statusView]);

  return (
    <PageShell>
      <div className="space-y-9">
        {/* TOP ROW: Breathable Open-Canvas Masthead + Ruled 4-Column Inventory Ledger Slip */}
        <section className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
          {/* Left (6/12): Editorial Control Header Directly on Parchment/Void Canvas */}
          <motion.div
            initial={instant ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: instant ? 0 : 0.32, ease: TICKET_EASE }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              <span>ADMIN CONSOLE · BOX-OFFICE CONTROL</span>
            </div>

            <h1 className="mt-3.5 font-display text-[clamp(2.1rem,4vw,3.15rem)] font-bold leading-[1.04] tracking-tight text-ink">
              Box-Office Control Ledger
            </h1>

            <p className="mt-3 max-w-xl text-sm sm:text-[15px] text-secondary leading-relaxed">
              Publish events, adjust seat inventory atomically, inspect attendee rosters, cascade
              cancellations safely, and settle pending INR refunds.
            </p>
          </motion.div>

          {/* Right (6/12): Crisp Printed Schedule Inventory Telemetry Slip */}
          <motion.aside
            initial={instant ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: instant ? 0 : 0.36,
              delay: instant ? 0 : 0.04,
              ease: STAMP_EASE,
            }}
            aria-label="Schedule inventory ledger"
            className="ticket-surface rounded-md overflow-hidden lg:col-span-6"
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
                SCHEDULE INVENTORY LEDGER
              </span>

              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin Scope</span>
              </span>
            </div>

            {/* Vertically Ruled 4-Column Metric Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-rule font-mono">
              <div className="px-4 py-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Listed</p>
                <p className="mt-2 text-2xl font-bold tabular-nums leading-none text-ink">
                  {metrics.listed}
                </p>
                <p className="mt-1.5 text-[10px] uppercase tracking-wider text-muted">Events</p>
              </div>

              <div className="px-4 py-4 border-l border-rule sm:border-l-0">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Scheduled</p>
                <p className="mt-2 text-2xl font-bold tabular-nums leading-none text-success">
                  {metrics.scheduled}
                </p>
                <p className="mt-1.5 text-[10px] uppercase tracking-wider text-muted">Active</p>
              </div>

              <div className="px-4 py-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Cancelled</p>
                <p className="mt-2 text-2xl font-bold tabular-nums leading-none text-danger">
                  {metrics.cancelled}
                </p>
                <p className="mt-1.5 text-[10px] uppercase tracking-wider text-muted">Voided</p>
              </div>

              <div className="px-4 py-4 border-l border-rule sm:border-l-0">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Open Seats</p>
                <p className="mt-2 text-2xl font-bold tabular-nums leading-none text-ink">
                  {metrics.openSeats.toLocaleString('en-IN')}
                </p>
                <p className="mt-1.5 text-[10px] uppercase tracking-wider text-muted">Remaining</p>
              </div>
            </div>
          </motion.aside>
        </section>

        {/* INTEGRATED EDITORIAL COMMAND RAIL (Replaces stacked floating toolbar card) */}
        <div className="border-b border-rule flex flex-wrap items-end justify-between gap-4">
          {/* Left: Flush Status View Tabs with Gliding Hairline Indicator */}
          <div
            role="tablist"
            aria-label="Filter admin schedule by status"
            className="flex items-center gap-6 sm:gap-8 -mb-px overflow-x-auto"
          >
            {LEDGER_VIEWS.map((view) => {
              const isActive = statusView === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStatusView(view.id)}
                  className={[
                    'relative inline-flex items-center gap-2 pb-3.5 text-sm transition-colors cursor-pointer whitespace-nowrap',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas rounded-xs',
                    isActive
                      ? 'font-semibold text-ink'
                      : 'font-medium text-secondary hover:text-ink',
                  ].join(' ')}
                >
                  <span>{view.label}</span>
                  <span
                    className={[
                      'font-mono text-[11px] tabular-nums transition-colors',
                      isActive ? 'text-accent font-semibold' : 'text-muted',
                    ].join(' ')}
                  >
                    {viewCounts[view.id]}
                  </span>

                  {isActive && (
                    <motion.span
                      layoutId="admin-ledger-active-tab"
                      transition={{ duration: instant ? 0 : 0.22, ease: TICKET_EASE }}
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-accent"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Right: Quiet Sync & Primary Create Event Action */}
          <div className="flex flex-wrap items-center gap-3 pb-3">
            <button
              type="button"
              onClick={fetchAdminEvents}
              disabled={isLoading}
              aria-label="Refresh admin event schedule"
              className="inline-flex items-center gap-1.5 px-2 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-secondary hover:text-ink transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas rounded-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-accent ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => setFormState({ open: true, event: null })}
              className="cursor-pointer"
            >
              <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Create Event</span>
            </Button>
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
                <h2 className="font-semibold text-ink">Unable to load admin schedule</h2>
                <p className="mt-1 text-sm text-secondary">{fetchError}</p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={fetchAdminEvents}
              className="cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : isLoading ? (
          <div className="space-y-3">
            <SkeletonCard variant="row" count={5} />
          </div>
        ) : events.length === 0 ? (
          /* PROPORTIONED CONSOLE NOTICE STUB */
          <motion.section
            initial={instant ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: instant ? 0 : 0.34, ease: STAMP_EASE }}
            aria-label="No events listed"
            className="py-5 sm:py-8 flex justify-center"
          >
            <div className="ticket-surface w-full max-w-2xl rounded-md overflow-hidden">
              <div className="flex items-center justify-between border-b border-rule bg-subtle/40 px-6 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                <span>CONSOLE // 00 LISTED</span>
                <span>SCOPE · FULL LEDGER</span>
              </div>

              <div className="px-6 sm:px-10 py-10 sm:py-12 text-center">
                <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-rule bg-canvas text-accent">
                  <Shield className="h-5 w-5" aria-hidden="true" />
                </div>

                <h2 className="mt-5 font-display text-2xl sm:text-[1.7rem] font-bold tracking-tight text-ink">
                  No events in database yet
                </h2>

                <p className="mx-auto mt-2.5 max-w-md text-sm sm:text-[15px] text-secondary leading-relaxed">
                  Publish your first event to open public booking, lock INR pricing, and manage
                  attendee rosters.
                </p>
              </div>

              <div className="ticket-divider bg-subtle/45 px-6 sm:px-10 py-5 flex flex-wrap items-center justify-between gap-4">
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                  LEDGER READY · INR (₹)
                </span>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setFormState({ open: true, event: null })}
                  className="cursor-pointer"
                >
                  <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Create First Event</span>
                </Button>
              </div>
            </div>
          </motion.section>
        ) : visibleEvents.length === 0 ? (
          <EmptyState
            icon={Shield}
            code="FILTER // 00"
            title={`No ${statusView} events in this view`}
            description="Switch back to All Listed to inspect every event currently loaded in the control ledger."
            action={
              <Button
                variant="secondary"
                onClick={() => setStatusView('all')}
                className="cursor-pointer"
              >
                Show All Listed
              </Button>
            }
          />
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={statusView}
              initial={instant ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={instant ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: instant ? 0 : 0.2, ease: TICKET_EASE }}
            >
              <AdminEventTable
                events={visibleEvents}
                onViewBookings={(event) => setBookingsTarget(event)}
                onEdit={(event) => setFormState({ open: true, event })}
                onAddSeats={(event) => setSeatsTarget(event)}
                onCancelEvent={(event) => setCancelTarget(event)}
                onDelete={(event) => setDeleteTarget(event)}
              />
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      <EventFormModal
        isOpen={formState.open}
        event={formState.event}
        onClose={() => setFormState({ open: false, event: null })}
        onSuccess={fetchAdminEvents}
      />

      <AddSeatsModal
        event={seatsTarget}
        onClose={() => setSeatsTarget(null)}
        onSuccess={fetchAdminEvents}
      />

      <CancelEventConfirmModal
        event={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onSuccess={fetchAdminEvents}
      />

      <DeleteEventConfirmModal
        event={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onSuccess={fetchAdminEvents}
      />

      <EventBookingsModal
        event={bookingsTarget}
        onClose={() => setBookingsTarget(null)}
        onRefundsProcessed={fetchAdminEvents}
      />
    </PageShell>
  );
}