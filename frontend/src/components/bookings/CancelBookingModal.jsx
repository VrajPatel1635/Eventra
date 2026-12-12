import { Calendar, Ticket, XCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '../../api/client.js';
import { formatEventDateTime, formatINR } from '../../utils/formatters.js';
import { FormErrorBanner } from '../auth/AuthChrome.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Modal } from '../ui/Modal.jsx';

function CancelBookingFormContent({ booking, onConfirmCancel, onClose }) {
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const show = booking.eventDetails ?? booking.eventSnapshot;
  const isPaid = Number(booking.totalPrice ?? 0) > 0;

  const handleConfirm = async () => {
    setServerError('');
    setIsSubmitting(true);

    try {
      await onConfirmCancel(booking.id);
      toast.success(
        `Booking cancelled — ${booking.tickets} seat${booking.tickets === 1 ? '' : 's'} returned to ${show?.name || 'event'}`
      );
      onClose?.();
    } catch (error) {
      const message = getApiErrorMessage(error, 'Unable to cancel this booking.');
      setServerError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-rule bg-subtle/50 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="neutral">{show?.eventCode}</Badge>
          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-ink tabular-nums">
            <Ticket className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'}
          </span>
        </div>

        <h3 className="font-sans text-base font-bold text-ink">{show?.name}</h3>

        <p className="inline-flex items-center gap-1.5 font-mono text-xs text-secondary tabular-nums">
          <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>{formatEventDateTime(show?.dateTime)}</span>
        </p>
      </div>

      <FormErrorBanner message={serverError} />

      <div className="rounded-md border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-ink space-y-1">
        <p className="font-semibold">
          Releasing {booking.tickets} seat{booking.tickets === 1 ? '' : 's'} back to box office
        </p>
        <p className="text-xs text-secondary leading-relaxed">
          {isPaid
            ? `Your paid total of ${formatINR(booking.totalPrice)} (INR) will automatically move to Pending Refund for organizer settlement.`
            : 'This free pass will be marked Cancelled with no refund due.'}
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-1">
        <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
          Keep Passes
        </Button>
        <Button variant="danger" loading={isSubmitting} onClick={handleConfirm}>
          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isSubmitting ? 'Cancelling...' : 'Confirm Cancellation'}</span>
        </Button>
      </div>
    </div>
  );
}

export function CancelBookingModal({ booking, onConfirmCancel, onClose }) {
  const show = booking?.eventDetails ?? booking?.eventSnapshot;

  return (
    <Modal
      isOpen={Boolean(booking)}
      onClose={onClose}
      eyebrow={show?.eventCode ? `CANCEL PASS // ${show.eventCode}` : 'CANCEL PASS'}
      title="Cancel Reserved Passes?"
      description="This action immediately restores your seats to public box-office availability."
      size="sm"
    >
      {booking && (
        <CancelBookingFormContent
          key={booking.id}
          booking={booking}
          onConfirmCancel={onConfirmCancel}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

