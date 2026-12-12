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
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { SkeletonCard } from '../components/ui/SkeletonCard.jsx';
import { EVENT_STATUS } from '../utils/constants.js';

export default function AdminDashboardPage() {
  const [events, setEvents] = useState([]);
  const [includePast, setIncludePast] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const [formState, setFormState] = useState({ open: false, event: null });
  const [seatsTarget, setSeatsTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [bookingsTarget, setBookingsTarget] = useState(null);

  const abortControllerRef = useRef(null);
  const requestVersionRef = useRef(0);

  const fetchAdminEvents = useCallback(
    async ({ pastFlag = includePast } = {}) => {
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
        const data = await eventsApi.listEvents(
          pastFlag ? { includePast: true } : {},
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
    },
    [includePast]
  );

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      fetchAdminEvents({ pastFlag: includePast });
    }, 0);

    return () => {
      window.clearTimeout(timerId);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [includePast, fetchAdminEvents]);

  const metrics = useMemo(() => {
    let scheduled = 0;
    let cancelled = 0;
    let openSeats = 0;

    for (const event of events) {
      if (event.status === EVENT_STATUS.CANCELLED) {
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

  const handleEventCancelled = useCallback(async () => {
    if (!includePast) {
      setIncludePast(true);
      return;
    }
    await fetchAdminEvents({ pastFlag: true });
  }, [includePast, fetchAdminEvents]);

  return (
    <PageShell>
      <div className="space-y-8">
        <section className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <Badge tone="accent" dot>
              ADMIN CONSOLE // BOX OFFICE CONTROL
            </Badge>
            <h1 className="mt-3 font-display text-[clamp(2rem,4vw,3.1rem)] font-extrabold leading-[1.06] tracking-tight text-ink">
              Box-Office Control Ledger
            </h1>
            <p className="mt-2.5 max-w-xl text-sm sm:text-base text-secondary leading-relaxed">
              Publish events, adjust seat inventory atomically, inspect attendee rosters, cascade
              cancellations safely, and settle pending INR refunds.
            </p>
          </div>

          <aside className="ticket-surface rounded-md p-4 sm:p-5 lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between border-b border-rule pb-2.5">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">
                SCHEDULE INVENTORY LEDGER
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Admin Scope
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">Listed Events</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-ink">{metrics.listed}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">Scheduled</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-success">
                  {metrics.scheduled}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">Cancelled</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-danger">
                  {metrics.cancelled}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">Open Seats</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-ink">
                  {metrics.openSeats}
                </p>
              </div>
            </div>
          </aside>
        </section>

        <div className="ticket-surface rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="include-past-toggle"
              className="inline-flex items-center gap-3 rounded-md border border-rule bg-subtle/45 px-3 py-2 text-xs sm:text-sm font-semibold text-ink cursor-pointer select-none hover:border-field transition-colors"
            >
              <input
                id="include-past-toggle"
                type="checkbox"
                checked={includePast}
                onChange={(event) => setIncludePast(event.target.checked)}
                className="h-4 w-4 accent-[var(--accent)] cursor-pointer"
              />
              <span>Include Past & Cancelled</span>
            </label>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => fetchAdminEvents({ pastFlag: includePast })}
              disabled={isLoading}
            >
              <RefreshCw
                className={['h-3.5 w-3.5', isLoading ? 'animate-spin' : ''].join(' ')}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
          </div>

          <Button
            variant="primary"
            size="md"
            onClick={() => setFormState({ open: true, event: null })}
          >
            <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Create Event</span>
          </Button>
        </div>

        {fetchError ? (
          <div
            role="alert"
            className="ticket-surface rounded-md border-danger/45 bg-danger-soft p-6 flex flex-wrap items-center justify-between gap-4"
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
              onClick={() => fetchAdminEvents({ pastFlag: includePast })}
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
          <EmptyState
            icon={Shield}
            code="CONSOLE // 00"
            title={
              includePast
                ? 'No events in database yet'
                : 'No upcoming scheduled events'
            }
            description={
              includePast
                ? 'Publish your first event to open public booking and track INR revenue.'
                : 'Toggle "Include Past & Cancelled" to inspect historical or cancelled events, or create a new show.'
            }
            action={
              <Button
                variant="primary"
                onClick={() => setFormState({ open: true, event: null })}
              >
                <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Create First Event</span>
              </Button>
            }
          />
        ) : (
          <AdminEventTable
            events={events}
            onViewBookings={(event) => setBookingsTarget(event)}
            onEdit={(event) => setFormState({ open: true, event })}
            onAddSeats={(event) => setSeatsTarget(event)}
            onCancelEvent={(event) => setCancelTarget(event)}
            onDelete={(event) => setDeleteTarget(event)}
          />
        )}
      </div>

      <EventFormModal
        isOpen={formState.open}
        event={formState.event}
        onClose={() => setFormState({ open: false, event: null })}
        onSuccess={() => fetchAdminEvents({ pastFlag: includePast })}
      />

      <AddSeatsModal
        event={seatsTarget}
        onClose={() => setSeatsTarget(null)}
        onSuccess={() => fetchAdminEvents({ pastFlag: includePast })}
      />

      <CancelEventConfirmModal
        event={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onSuccess={handleEventCancelled}
      />

      <DeleteEventConfirmModal
        event={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onSuccess={() => fetchAdminEvents({ pastFlag: includePast })}
      />

      <EventBookingsModal
        event={bookingsTarget}
        onClose={() => setBookingsTarget(null)}
        onRefundsProcessed={() => fetchAdminEvents({ pastFlag: includePast })}
      />
    </PageShell>
  );
}

