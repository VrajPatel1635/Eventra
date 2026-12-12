import { motion } from 'framer-motion';
import { Calendar, Clock, Info, MapPin, Ticket, XCircle } from 'lucide-react';
import { BOOKING_STATUS, EVENT_STATUS, REFUND_STATUS } from '../../utils/constants.js';
import {
  formatCompactTimestamp,
  formatEventDateTime,
  formatINR,
  isEventStarted,
} from '../../utils/formatters.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

const TICKET_EASE = [0.22, 1, 0.36, 1];

const REFUND_BADGE_MAP = {
  [REFUND_STATUS.PENDING]: { tone: 'warning', label: 'Refund Pending' },
  [REFUND_STATUS.PROCESSED]: { tone: 'success', label: 'Refund Processed' },
  [REFUND_STATUS.NOT_APPLICABLE]: { tone: 'neutral', label: 'No Refund Due' },
};

const getRefundAuditNote = (booking) => {
  const formattedTotal = formatINR(booking.totalPrice);

  if (booking.refundStatus === REFUND_STATUS.PENDING) {
    return `Refund of ${formattedTotal} (${booking.currency || 'INR'}) is pending processing.`;
  }

  if (booking.refundStatus === REFUND_STATUS.PROCESSED) {
    const refundedDate = formatCompactTimestamp(booking.refundedAt);
    return `Refund of ${formattedTotal} (${booking.currency || 'INR'}) processed on ${refundedDate}.`;
  }

  return 'Complimentary pass — no monetary refund due.';
};

export function BookingCard({ booking, index = 0, onRequestCancel }) {
  const show = booking.eventDetails ?? booking.eventSnapshot;
  const isConfirmed = booking.status === BOOKING_STATUS.CONFIRMED;
  const isCancelled = booking.status === BOOKING_STATUS.CANCELLED;
  const isEventCancelledByAdmin = show?.status === EVENT_STATUS.CANCELLED;
  const hasStarted = isEventStarted(show?.dateTime);

  const canCancel = isConfirmed && !isEventCancelledByAdmin && !hasStarted;

  const refundBadge =
    REFUND_BADGE_MAP[booking.refundStatus] ?? REFUND_BADGE_MAP[REFUND_STATUS.NOT_APPLICABLE];

  const cancelledByLabel =
    booking.cancelledBy === 'admin' ? 'Cancelled by Organizer' : 'Cancelled by You';

  const unitPrice = booking.eventSnapshot?.ticketPrice ?? show?.ticketPrice ?? 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.26,
        delay: Math.min(index * 0.035, 0.2),
        ease: TICKET_EASE,
      }}
      className="ticket-surface rounded-md overflow-hidden"
    >
      <div className="p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral">{show?.category || 'event'}</Badge>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted tabular-nums">
                {show?.eventCode}
              </span>
              <Badge tone={isConfirmed ? 'success' : 'danger'} dot>
                {isConfirmed ? 'Confirmed' : 'Cancelled'}
              </Badge>
              {isCancelled && (
                <Badge tone={refundBadge.tone} dot>
                  {refundBadge.label}
                </Badge>
              )}
            </div>

            <div>
              <h2 className="font-sans text-lg sm:text-xl font-bold tracking-tight text-ink">
                {show?.name}
              </h2>
              <p className="mt-1 inline-flex items-start gap-1.5 text-sm text-secondary">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>{show?.venue}</span>
              </p>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1 font-mono text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-ink">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                <span>Showtime: {formatEventDateTime(show?.dateTime)}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-secondary">
                <Clock className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                <span>Booked: {formatCompactTimestamp(booking.bookedAt)}</span>
              </span>
            </div>
          </div>

          <div className="shrink-0 rounded-md border border-rule bg-subtle/50 px-4 py-3 sm:min-w-48 flex sm:flex-col justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">
                PASSES HELD
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-base font-bold tabular-nums text-ink">
                <Ticket className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'}
                </span>
              </p>
            </div>

            <div className="text-right sm:text-left">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">
                LOCKED TOTAL ({booking.currency || 'INR'})
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-ink">
                {formatINR(booking.totalPrice, { freeLabel: 'FREE (₹0)' })}
              </p>
              <p className="font-mono text-[11px] text-muted tabular-nums">
                {formatINR(unitPrice, { freeLabel: '₹0' })} × {booking.tickets}
              </p>
            </div>
          </div>
        </div>

        {isCancelled && (
          <div className="rounded-md border border-rule bg-subtle/45 px-4 py-3 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <Info className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                <span>{cancelledByLabel}</span>
              </span>
              {booking.cancelledAt && (
                <span className="font-mono text-[11px] text-muted tabular-nums">
                  {formatCompactTimestamp(booking.cancelledAt)}
                </span>
              )}
            </div>

            {booking.cancellationReason && (
              <p className="text-secondary">
                Reason: <span className="text-ink">{booking.cancellationReason}</span>
              </p>
            )}

            <p className="font-mono text-[11px] text-secondary tabular-nums">
              {getRefundAuditNote(booking)}
            </p>
          </div>
        )}
      </div>

      <div className="ticket-divider bg-subtle/45 px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-widest text-muted tabular-nums">
          REF // {String(booking.id).slice(-8).toUpperCase()}
          {!booking.eventDetails?.id && ' · ARCHIVED EVENT'}
        </span>

        {canCancel ? (
          <Button
            variant="danger"
            size="sm"
            onClick={() => onRequestCancel?.(booking)}
          >
            <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Cancel Booking</span>
          </Button>
        ) : (
          <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
            {isCancelled
              ? 'Cancellation recorded'
              : isEventCancelledByAdmin
                ? 'Event cancelled by organizer'
                : 'Showtime passed · locked'}
          </span>
        )}
      </div>
    </motion.article>
  );
}

