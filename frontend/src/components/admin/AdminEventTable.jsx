import { Ban, Calendar, Pencil, PlusCircle, Trash2, Users } from 'lucide-react';
import { EVENT_STATUS } from '../../utils/constants.js';
import {
  formatCompactTimestamp,
  formatEventDateTime,
  formatINR,
  isEventStarted,
} from '../../utils/formatters.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

const getRowState = (event) => {
  const isCancelled = event.status === EVENT_STATUS.CANCELLED;
  const hasStarted = isEventStarted(event.dateTime);
  return { isCancelled, hasStarted };
};

function EventActionButtons({
  event,
  isCancelled,
  onViewBookings,
  onEdit,
  onAddSeats,
  onCancelEvent,
  onDelete,
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        variant="secondary"
        size="sm"
        onClick={() => onViewBookings(event)}
        title="Inspect bookings & refunds"
      >
        <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Roster</span>
      </Button>

      <Button
        variant="subtle"
        size="sm"
        disabled={isCancelled}
        onClick={() => onEdit(event)}
        title={isCancelled ? 'Cannot edit a cancelled event' : 'Edit event details'}
      >
        <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Edit</span>
      </Button>

      <Button
        variant="subtle"
        size="sm"
        disabled={isCancelled}
        onClick={() => onAddSeats(event)}
        title={isCancelled ? 'Cannot add seats to a cancelled event' : 'Add seat inventory'}
      >
        <PlusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Seats</span>
      </Button>

      <Button
        variant="ghost"
        size="sm"
        disabled={isCancelled}
        onClick={() => onCancelEvent(event)}
        title={isCancelled ? 'Event already cancelled' : 'Cancel event & queue refunds'}
      >
        <Ban className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
        <span>Cancel</span>
      </Button>

      <Button
        variant="ghost"
        size="sm"
        onClick={() => onDelete(event)}
        title="Delete event"
        className="text-danger hover:bg-danger-soft hover:text-danger"
      >
        <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Delete</span>
      </Button>
    </div>
  );
}

export function AdminEventTable({
  events,
  onViewBookings,
  onEdit,
  onAddSeats,
  onCancelEvent,
  onDelete,
}) {
  return (
    <div className="space-y-4">
      <div className="hidden lg:block ticket-surface rounded-md overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-rule bg-subtle/60 font-mono text-[11px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-5 py-3.5">Event</th>
              <th className="px-4 py-3.5">Schedule</th>
              <th className="px-4 py-3.5 text-right">Price (INR)</th>
              <th className="px-4 py-3.5 text-right">Seats</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-5 py-3.5">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-rule bg-surface">
            {events.map((event) => {
              const { isCancelled, hasStarted } = getRowState(event);

              return (
                <tr key={event.id} className="hover:bg-subtle/30 transition-colors">
                  <td className="px-5 py-4 align-top">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="neutral">{event.eventCode}</Badge>
                      <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                        {event.category}
                      </span>
                    </div>
                    <p className="mt-1.5 font-semibold text-ink">{event.name}</p>
                    <p className="mt-0.5 text-xs text-secondary">{event.venue}</p>
                  </td>

                  <td className="px-4 py-4 align-top font-mono text-xs tabular-nums text-ink whitespace-nowrap">
                    <p>{formatEventDateTime(event.dateTime)}</p>
                    {!isCancelled && hasStarted && (
                      <p className="mt-1 text-[11px] uppercase text-muted">Past showtime</p>
                    )}
                  </td>

                  <td className="px-4 py-4 align-top text-right font-mono font-bold tabular-nums text-ink whitespace-nowrap">
                    {formatINR(event.ticketPrice, { freeLabel: 'FREE' })}
                  </td>

                  <td className="px-4 py-4 align-top text-right font-mono font-bold tabular-nums whitespace-nowrap">
                    <span className={event.seatsAvailable === 0 ? 'text-danger' : 'text-ink'}>
                      {event.seatsAvailable}
                    </span>
                  </td>

                  <td className="px-4 py-4 align-top">
                    <Badge dot tone={isCancelled ? 'danger' : 'success'}>
                      {isCancelled ? 'Cancelled' : 'Scheduled'}
                    </Badge>
                    {isCancelled && event.cancelledAt && (
                      <p className="mt-1.5 font-mono text-[10px] text-muted tabular-nums">
                        {formatCompactTimestamp(event.cancelledAt)}
                      </p>
                    )}
                  </td>

                  <td className="px-5 py-4 align-top">
                    <EventActionButtons
                      event={event}
                      isCancelled={isCancelled}
                      onViewBookings={onViewBookings}
                      onEdit={onEdit}
                      onAddSeats={onAddSeats}
                      onCancelEvent={onCancelEvent}
                      onDelete={onDelete}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 lg:hidden">
        {events.map((event) => {
          const { isCancelled, hasStarted } = getRowState(event);

          return (
            <article key={event.id} className="ticket-surface rounded-md overflow-hidden">
              <div className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">{event.eventCode}</Badge>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      {event.category}
                    </span>
                  </div>

                  <Badge dot tone={isCancelled ? 'danger' : 'success'}>
                    {isCancelled ? 'Cancelled' : 'Scheduled'}
                  </Badge>
                </div>

                <div>
                  <h2 className="font-sans text-base font-bold text-ink">{event.name}</h2>
                  <p className="mt-0.5 text-xs text-secondary">{event.venue}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3 font-mono text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-ink">
                    <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>{formatEventDateTime(event.dateTime)}</span>
                  </span>

                  <div className="flex items-center gap-4">
                    <strong className="text-ink">
                      {formatINR(event.ticketPrice, { freeLabel: 'FREE' })}
                    </strong>
                    <span className={event.seatsAvailable === 0 ? 'text-danger' : 'text-secondary'}>
                      {event.seatsAvailable} seats
                    </span>
                  </div>
                </div>

                {(isCancelled && event.cancelledAt) || (!isCancelled && hasStarted) ? (
                  <p className="font-mono text-[11px] text-muted tabular-nums">
                    {isCancelled
                      ? `Cancelled at ${formatCompactTimestamp(event.cancelledAt)}`
                      : 'Showtime passed'}
                  </p>
                ) : null}
              </div>

              <div className="ticket-divider bg-subtle/45 px-4 sm:px-5 py-3">
                <EventActionButtons
                  event={event}
                  isCancelled={isCancelled}
                  onViewBookings={onViewBookings}
                  onEdit={onEdit}
                  onAddSeats={onAddSeats}
                  onCancelEvent={onCancelEvent}
                  onDelete={onDelete}
                />
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

