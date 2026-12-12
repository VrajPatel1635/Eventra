import { AlertCircle, CheckCircle2, RefreshCw, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '../../api/client.js';
import { eventsApi } from '../../api/events.api.js';
import { BOOKING_STATUS, REFUND_STATUS } from '../../utils/constants.js';
import { formatCompactTimestamp, formatINR } from '../../utils/formatters.js';
import { FormErrorBanner } from '../auth/AuthChrome.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { Modal } from '../ui/Modal.jsx';
import { SkeletonCard } from '../ui/SkeletonCard.jsx';

const REFUND_STATUS_META = {
  [REFUND_STATUS.PENDING]: { tone: 'warning', label: 'Pending' },
  [REFUND_STATUS.PROCESSED]: { tone: 'success', label: 'Processed' },
  [REFUND_STATUS.NOT_APPLICABLE]: { tone: 'neutral', label: 'N/A' },
};

function EventBookingsContent({ eventId, onRefundsProcessed }) {
  const [roster, setRoster] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [isProcessingRefunds, setIsProcessingRefunds] = useState(false);

  const loadRoster = useCallback(
    async ({ signalState } = {}) => {
      setIsLoading(true);
      setLoadError('');

      try {
        const data = await eventsApi.getEventBookings(eventId);
        if (signalState && !signalState.active) return;
        setRoster(data);
      } catch (error) {
        if (signalState && !signalState.active) return;
        setLoadError(getApiErrorMessage(error, 'Unable to load event bookings roster.'));
      } finally {
        if (!signalState || signalState.active) {
          setIsLoading(false);
        }
      }
    },
    [eventId]
  );

  useEffect(() => {
    const signalState = { active: true };
    const timerId = window.setTimeout(() => {
      loadRoster({ signalState });
    }, 0);

    return () => {
      signalState.active = false;
      window.clearTimeout(timerId);
    };
  }, [loadRoster]);

  const handleProcessRefunds = async () => {
    setActionError('');
    setIsProcessingRefunds(true);

    try {
      const result = await eventsApi.processEventRefunds(eventId);
      toast.success(
        `Processed ${result.processedCount} pending INR refund${result.processedCount === 1 ? '' : 's'}`
      );
      await loadRoster();
      onRefundsProcessed?.();
    } catch (error) {
      const message = getApiErrorMessage(error, 'Failed to process pending refunds.');
      setActionError(message);
      toast.error(message);
    } finally {
      setIsProcessingRefunds(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        <SkeletonCard variant="row" count={4} />
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="rounded-md border border-danger/45 bg-danger-soft p-5 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 h-4 w-4 text-danger shrink-0" aria-hidden="true" />
          <p className="text-sm font-medium text-ink">{loadError}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => loadRoster()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Retry</span>
        </Button>
      </div>
    );
  }

  const summary = roster?.summary ?? {};
  const bookings = roster?.bookings ?? [];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
        <div className="rounded-md border border-rule bg-subtle/45 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted">Tickets Sold</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-ink">{summary.ticketsSold ?? 0}</p>
          <p className="text-[10px] text-secondary tabular-nums">
            {summary.confirmedCount ?? 0} confirmed
          </p>
        </div>

        <div className="rounded-md border border-rule bg-subtle/45 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted">Confirmed INR</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-success">
            {formatINR(summary.confirmedRevenueInr ?? 0)}
          </p>
          <p className="text-[10px] text-secondary">Active revenue</p>
        </div>

        <div className="rounded-md border border-rule bg-subtle/45 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted">Pending Refunds</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-warning">
            {formatINR(summary.pendingRefundAmountInr ?? 0)}
          </p>
          <p className="text-[10px] text-secondary tabular-nums">
            {summary.pendingRefundCount ?? 0} pending
          </p>
        </div>

        <div className="rounded-md border border-rule bg-subtle/45 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted">Processed Refunds</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-ink">
            {formatINR(summary.processedRefundAmountInr ?? 0)}
          </p>
          <p className="text-[10px] text-secondary tabular-nums">
            {summary.cancelledCount ?? 0} cancelled total
          </p>
        </div>
      </div>

      <FormErrorBanner message={actionError} />

      {(summary.pendingRefundCount ?? 0) > 0 && (
        <div className="rounded-md border border-warning/40 bg-warning-soft px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-ink">
            <span className="font-semibold">
              {summary.pendingRefundCount} paid booking
              {summary.pendingRefundCount === 1 ? '' : 's'} awaiting refund
            </span>{' '}
            <span className="font-mono font-bold tabular-nums">
              ({formatINR(summary.pendingRefundAmountInr)})
            </span>
          </div>

          <Button
            variant="primary"
            size="sm"
            loading={isProcessingRefunds}
            onClick={handleProcessRefunds}
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isProcessingRefunds ? 'Settling Refunds...' : 'Process Pending Refunds'}</span>
          </Button>
        </div>
      )}

      {bookings.length === 0 ? (
        <EmptyState
          icon={Users}
          code="ROSTER // 00"
          title="No bookings recorded yet"
          description="Attendee ticket reservations and INR payment summaries will appear here once booked."
        />
      ) : (
        <>
          <div className="hidden md:block overflow-x-auto rounded-md border border-rule">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-rule bg-subtle/60 font-mono text-[10px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-2.5">Attendee</th>
                  <th className="px-3 py-2.5 text-right">Tickets</th>
                  <th className="px-3 py-2.5 text-right">INR Total</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Refund</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule bg-surface">
                {bookings.map((booking) => {
                  const isConfirmed = booking.status === BOOKING_STATUS.CONFIRMED;
                  const refundMeta =
                    REFUND_STATUS_META[booking.refundStatus] ??
                    REFUND_STATUS_META[REFUND_STATUS.NOT_APPLICABLE];

                  return (
                    <tr key={booking.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">
                          {booking.userDetails?.name || 'Removed User'}
                        </p>
                        <p className="font-mono text-[11px] text-secondary">
                          {booking.userDetails?.email || booking.user || '—'}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-bold tabular-nums text-ink">
                        {booking.tickets}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-bold tabular-nums text-ink">
                        {formatINR(booking.totalPrice, { freeLabel: 'FREE' })}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={isConfirmed ? 'success' : 'danger'} dot>
                          {booking.status}
                        </Badge>
                        {!isConfirmed && booking.cancelledBy && (
                          <p className="mt-1 font-mono text-[10px] uppercase text-muted">
                            by {booking.cancelledBy}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={refundMeta.tone}>{refundMeta.label}</Badge>
                        {booking.refundedAt && (
                          <p className="mt-1 font-mono text-[10px] text-muted tabular-nums">
                            {formatCompactTimestamp(booking.refundedAt)}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-2.5 md:hidden">
            {bookings.map((booking) => {
              const isConfirmed = booking.status === BOOKING_STATUS.CONFIRMED;
              const refundMeta =
                REFUND_STATUS_META[booking.refundStatus] ??
                REFUND_STATUS_META[REFUND_STATUS.NOT_APPLICABLE];

              return (
                <div
                  key={booking.id}
                  className="rounded-md border border-rule bg-surface p-3.5 space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink truncate">
                        {booking.userDetails?.name || 'Removed User'}
                      </p>
                      <p className="font-mono text-[11px] text-secondary truncate">
                        {booking.userDetails?.email || booking.user || '—'}
                      </p>
                    </div>
                    <Badge tone={isConfirmed ? 'success' : 'danger'} dot>
                      {booking.status}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between border-t border-rule pt-2 font-mono tabular-nums">
                    <span className="text-secondary">
                      {booking.tickets} × {formatINR(booking.totalPrice, { freeLabel: 'FREE' })}
                    </span>
                    <Badge tone={refundMeta.tone}>{refundMeta.label}</Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export function EventBookingsModal({ event, onClose, onRefundsProcessed }) {
  return (
    <Modal
      isOpen={Boolean(event)}
      onClose={onClose}
      eyebrow={event ? `ATTENDEE LEDGER // ${event.eventCode}` : 'EVENT BOOKINGS'}
      title={event ? `${event.name} — Bookings & Refunds` : 'Event Bookings'}
      description="Inspect confirmed attendee counts, INR totals, and settle pending cancellation refunds."
      size="lg"
    >
      {event && (
        <EventBookingsContent
          key={event.id}
          eventId={event.id}
          onRefundsProcessed={onRefundsProcessed}
        />
      )}
    </Modal>
  );
}

