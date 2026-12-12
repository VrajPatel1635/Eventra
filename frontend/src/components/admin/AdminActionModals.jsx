import { AlertTriangle, Ban, Calendar, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '../../api/client.js';
import { eventsApi } from '../../api/events.api.js';
import { formatEventDateTime } from '../../utils/formatters.js';
import { FormErrorBanner } from '../auth/AuthChrome.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Modal } from '../ui/Modal.jsx';

function EventTargetSummary({ event }) {
  return (
    <div className="rounded-md border border-rule bg-subtle/50 p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone="neutral">{event.eventCode}</Badge>
        <span className="font-mono text-xs text-secondary tabular-nums">
          {event.seatsAvailable} seats left
        </span>
      </div>
      <h3 className="font-sans text-base font-bold text-ink">{event.name}</h3>
      <p className="inline-flex items-center gap-1.5 font-mono text-xs text-secondary tabular-nums">
        <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        <span>{formatEventDateTime(event.dateTime)}</span>
      </p>
    </div>
  );
}

function CancelEventContent({ event, onClose, onSuccess }) {
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirm = async () => {
    setServerError('');
    setIsSubmitting(true);

    try {
      const result = await eventsApi.cancelEvent(event.id);
      const count = result.cancelledBookingsCount ?? 0;
      toast.success(
        count > 0
          ? `Event ${event.eventCode} cancelled · ${count} active booking${count === 1 ? '' : 's'} queued for INR refund`
          : `Event ${event.eventCode} marked cancelled`
      );
      await onSuccess?.(result.event);
      onClose?.();
    } catch (error) {
      const message = getApiErrorMessage(error, 'Failed to cancel event.');
      setServerError(message);
      toast.error(message);

      if (error?.response?.status === 409) {
        onSuccess?.();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <EventTargetSummary event={event} />

      <FormErrorBanner message={serverError} />

      <div className="rounded-md border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-ink space-y-1.5">
        <p className="inline-flex items-center gap-2 font-semibold">
          <AlertTriangle className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
          <span>Cascade Impact Warning</span>
        </p>
        <ul className="list-disc pl-5 text-xs text-secondary space-y-1 leading-relaxed">
          <li>Hides the event from public discovery and search endpoints.</li>
          <li>Blocks all new bookings, edits, and seat additions immediately.</li>
          <li>
            Automatically marks all active confirmed bookings as <strong>Cancelled</strong> and
            queues paid INR totals as <strong>Pending Refund</strong>.
          </li>
        </ul>
      </div>

      <div className="flex items-center justify-end gap-3 pt-1">
        <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
          Keep Scheduled
        </Button>
        <Button variant="danger" loading={isSubmitting} onClick={handleConfirm}>
          <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isSubmitting ? 'Cancelling Event...' : 'Confirm Cancel Event'}</span>
        </Button>
      </div>
    </div>
  );
}

export function CancelEventConfirmModal({ event, onClose, onSuccess }) {
  return (
    <Modal
      isOpen={Boolean(event)}
      onClose={onClose}
      eyebrow={event ? `ORGANIZER ACTION // ${event.eventCode}` : 'CANCEL EVENT'}
      title="Cancel Event & Cascade Bookings?"
      description="Cancelling preserves the audit record and initiates INR refund queues."
      size="md"
    >
      {event && (
        <CancelEventContent
          key={event.id}
          event={event}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

function DeleteEventContent({ event, onClose, onSuccess }) {
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirm = async () => {
    setServerError('');
    setIsSubmitting(true);

    try {
      await eventsApi.deleteEvent(event.id);
      toast.success(`Event ${event.eventCode} permanently deleted`);
      await onSuccess?.();
      onClose?.();
    } catch (error) {
      const message = getApiErrorMessage(error, 'Failed to delete event.');
      const displayMessage =
        error?.response?.status === 409
          ? `${message} Cancel the event first to settle confirmed bookings.`
          : message;
      setServerError(displayMessage);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <EventTargetSummary event={event} />

      <FormErrorBanner message={serverError} />

      <div className="rounded-md border border-danger/35 bg-danger-soft px-4 py-3 text-xs text-ink space-y-1">
        <p className="font-semibold">Permanent Removal Guard</p>
        <p className="text-secondary leading-relaxed">
          Deletion permanently removes the event record (existing attendee booking snapshots remain
          preserved in My Bookings). Events with active confirmed bookings cannot be deleted until
          cancelled first.
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-1">
        <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button variant="danger" loading={isSubmitting} onClick={handleConfirm}>
          <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isSubmitting ? 'Deleting...' : 'Delete Permanently'}</span>
        </Button>
      </div>
    </div>
  );
}

export function DeleteEventConfirmModal({ event, onClose, onSuccess }) {
  return (
    <Modal
      isOpen={Boolean(event)}
      onClose={onClose}
      eyebrow={event ? `PERMANENT ACTION // ${event.eventCode}` : 'DELETE EVENT'}
      title="Delete Event Record?"
      description="Only events with zero active confirmed bookings can be deleted."
      size="sm"
    >
      {event && (
        <DeleteEventContent
          key={event.id}
          event={event}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

