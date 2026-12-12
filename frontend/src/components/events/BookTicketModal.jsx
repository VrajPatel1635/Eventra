import { Calendar, MapPin, Minus, Plus, Ticket } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { bookingsApi } from '../../api/bookings.api.js';
import { getApiErrorMessage } from '../../api/client.js';
import { formatEventDateTime, formatINR, isEventCancelled, isEventStarted } from '../../utils/formatters.js';
import { validateTicketSelection } from '../../utils/validators.js';
import { FormErrorBanner } from '../auth/AuthChrome.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Modal } from '../ui/Modal.jsx';

const roundINR = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const QUICK_PRESETS = [1, 2, 4];

function BookingFormContent({ event, onClose, onSuccess, onConflictRefresh }) {
  const [ticketInput, setTicketInput] = useState('1');
  const [fieldError, setFieldError] = useState('');
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const maxSeats = Math.max(0, Number(event.seatsAvailable ?? 0));
  const unavailable =
    isEventCancelled(event) || isEventStarted(event) || maxSeats <= 0;

  const numericTickets = Number(ticketInput);
  const isWholeValid =
    ticketInput.trim() !== '' &&
    Number.isInteger(numericTickets) &&
    numericTickets >= 1 &&
    numericTickets <= maxSeats;

  const liveTotal = isWholeValid
    ? formatINR(roundINR(Number(event.ticketPrice) * numericTickets))
    : '—';

  const applyQuantity = (nextValue) => {
    const asString = String(nextValue);
    setTicketInput(asString);
    setFieldError(validateTicketSelection(asString, maxSeats));
    if (serverError) setServerError('');
  };

  const handleStep = (delta) => {
    const baseline = Number.isInteger(numericTickets) && numericTickets >= 1 ? numericTickets : 1;
    const clamped = Math.min(Math.max(1, baseline + delta), Math.max(1, maxSeats));
    applyQuantity(clamped);
  };

  const handleSubmit = async (submitEvent) => {
    submitEvent.preventDefault();
    setServerError('');

    const validationMessage = validateTicketSelection(ticketInput, maxSeats);
    if (validationMessage) {
      setFieldError(validationMessage);
      return;
    }

    setFieldError('');
    setIsSubmitting(true);

    try {
      const data = await bookingsApi.bookTickets(event.id, numericTickets);
      const booked = data.booking;
      toast.success(
        `Booked ${booked.tickets} ticket${booked.tickets === 1 ? '' : 's'} for ${event.name} (${formatINR(booked.totalPrice)})`
      );
      await onSuccess?.(booked);
      onClose?.();
    } catch (error) {
      const message = getApiErrorMessage(error, 'Could not complete reservation.');
      setServerError(message);
      toast.error(message);

      const status = error?.response?.status;
      if (status === 409 || status === 400) {
        onConflictRefresh?.(event.id);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="rounded-md border border-rule bg-subtle/50 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="neutral">{event.eventCode}</Badge>
          <Badge tone={maxSeats > 0 ? 'success' : 'danger'} dot>
            {maxSeats} seat{maxSeats === 1 ? '' : 's'} available
          </Badge>
        </div>

        <h3 className="font-sans text-base font-bold text-ink">{event.name}</h3>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary font-mono">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            {event.venue}
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            {formatEventDateTime(event.dateTime)}
          </span>
        </div>
      </div>

      <FormErrorBanner message={serverError} />

      <div>
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="booking-ticket-count"
            className="font-mono text-[11px] font-semibold uppercase tracking-wider text-secondary"
          >
            Number of Tickets
          </label>
          <span className="font-mono text-xs text-muted tabular-nums">
            {formatINR(event.ticketPrice, { freeLabel: 'FREE' })} / ticket
          </span>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            disabled={isSubmitting || unavailable || (Number.isInteger(numericTickets) && numericTickets <= 1)}
            aria-label="Decrease ticket count"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-field bg-surface text-ink hover:bg-subtle disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>

          <input
            id="booking-ticket-count"
            name="tickets"
            type="number"
            inputMode="numeric"
            min={1}
            max={Math.max(1, maxSeats)}
            step={1}
            disabled={isSubmitting || unavailable}
            value={ticketInput}
            onChange={(e) => applyQuantity(e.target.value)}
            aria-invalid={Boolean(fieldError) || undefined}
            className={[
              'h-10 flex-1 rounded-md border bg-surface px-3 text-center font-mono text-base font-bold tabular-nums text-ink',
              'focus:outline-none',
              fieldError
                ? 'border-danger focus:border-danger focus:ring-1 focus:ring-danger'
                : 'border-field focus:border-accent focus:ring-1 focus:ring-accent',
            ].join(' ')}
          />

          <button
            type="button"
            onClick={() => handleStep(1)}
            disabled={
              isSubmitting ||
              unavailable ||
              (Number.isInteger(numericTickets) && numericTickets >= maxSeats)
            }
            aria-label="Increase ticket count"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-field bg-surface text-ink hover:bg-subtle disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {fieldError && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
            {fieldError}
          </p>
        )}

        {!unavailable && (
          <div className="mt-2.5 flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted">Quick:</span>
            {QUICK_PRESETS.filter((preset) => preset <= maxSeats).map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={isSubmitting}
                onClick={() => applyQuantity(preset)}
                className={[
                  'rounded-sm border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer',
                  numericTickets === preset
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-rule bg-surface text-secondary hover:border-field hover:text-ink',
                ].join(' ')}
              >
                {preset}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-md border border-rule bg-surface p-4 flex items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">
            LOCKED TOTAL · INR
          </p>
          <p className="mt-0.5 text-xs text-secondary">
            Snapshot price locked immediately on confirmation
          </p>
        </div>
        <p className="font-mono text-2xl font-bold tabular-nums text-ink">{liveTotal}</p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-1">
        <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={isSubmitting} disabled={unavailable}>
          <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isSubmitting ? 'Reserving Seats...' : 'Confirm Booking'}</span>
        </Button>
      </div>
    </form>
  );
}

export function BookTicketModal({ event, onClose, onSuccess, onConflictRefresh }) {
  return (
    <Modal
      isOpen={Boolean(event)}
      onClose={onClose}
      eyebrow={event ? `RESERVE // ${event.eventCode}` : 'RESERVE SEATS'}
      title="Reserve Box-Office Tickets"
      description="Whole seats lock atomically in real time at listed INR face value."
      size="md"
    >
      {event && (
        <BookingFormContent
          key={event.id}
          event={event}
          onClose={onClose}
          onSuccess={onSuccess}
          onConflictRefresh={onConflictRefresh}
        />
      )}
    </Modal>
  );
}

