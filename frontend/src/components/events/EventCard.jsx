import { motion } from 'framer-motion';
import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import {
  formatEventDateTime,
  formatINR,
  getEventAvailabilityState,
} from '../../utils/formatters.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

const AVAILABILITY_META = {
  available: { tone: 'success', label: 'Available', buttonLabel: 'Book Seats' },
  limited: { tone: 'warning', label: 'Limited', buttonLabel: 'Book Seats' },
  sold_out: { tone: 'danger', label: 'Sold out', buttonLabel: 'Sold Out' },
  started: { tone: 'neutral', label: 'Started', buttonLabel: 'Started' },
  cancelled: { tone: 'danger', label: 'Cancelled', buttonLabel: 'Cancelled' },
};

const TICKET_EASE = [0.22, 1, 0.36, 1];

export function EventCard({ event, index = 0, onBookClick }) {
  const availability = getEventAvailabilityState(event);
  const meta = AVAILABILITY_META[availability] ?? AVAILABILITY_META.available;
  const isDisabled =
    availability === 'sold_out' || availability === 'started' || availability === 'cancelled';

  const priceDisplay = formatINR(event.ticketPrice, { freeLabel: 'FREE' });

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index * 0.035, 0.22),
        ease: TICKET_EASE,
      }}
      className="ticket-surface rounded-md overflow-hidden flex flex-col justify-between transition-transform duration-200 ease-[var(--ease-ticket)] hover:-translate-y-0.5"
    >
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Badge tone="neutral">{event.category}</Badge>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted tabular-nums truncate">
              {event.eventCode}
            </span>
          </div>

          <Badge tone={meta.tone} dot>
            {meta.label}
          </Badge>
        </div>

        <div>
          <h2 className="font-sans text-lg font-bold tracking-tight leading-snug text-ink">
            {event.name}
          </h2>
          <p className="mt-1.5 inline-flex items-start gap-1.5 text-sm text-secondary">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>{event.venue}</span>
          </p>
        </div>

        <div className="space-y-1.5 border-t border-rule pt-3 font-mono text-xs tabular-nums">
          <div className="flex items-center gap-2 text-ink">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span>{formatEventDateTime(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2 text-secondary">
            <Users className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
            <span>
              {event.seatsAvailable > 0
                ? `${event.seatsAvailable} seat${event.seatsAvailable === 1 ? '' : 's'} remaining`
                : '0 seats remaining'}
            </span>
          </div>
        </div>
      </div>

      <div className="ticket-divider bg-subtle/45 px-5 py-4 flex items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">
            {Number(event.ticketPrice) === 0 ? 'ENTRY' : 'ADMISSION · INR'}
          </p>
          <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-ink">
            {priceDisplay}
          </p>
        </div>

        <Button
          variant={isDisabled ? 'secondary' : 'primary'}
          size="md"
          disabled={isDisabled}
          onClick={() => onBookClick?.(event)}
        >
          {!isDisabled && <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />}
          <span>{meta.buttonLabel}</span>
        </Button>
      </div>
    </motion.article>
  );
}

