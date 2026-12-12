import { PlusCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '../../api/client.js';
import { eventsApi } from '../../api/events.api.js';
import { validateAddSeatsInput } from '../../utils/validators.js';
import { FormErrorBanner } from '../auth/AuthChrome.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
import { Modal } from '../ui/Modal.jsx';

const SEAT_PRESETS = [10, 25, 50];

function AddSeatsFormContent({ event, onClose, onSuccess }) {
  const [seatsInput, setSeatsInput] = useState('10');
  const [fieldError, setFieldError] = useState('');
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validation = validateAddSeatsInput(seatsInput);
  const currentSeats = Number(event.seatsAvailable ?? 0);
  const projectedTotal = validation.isValid ? currentSeats + validation.seats : '—';

  const handleSeatsChange = (nextValue) => {
    const asString = String(nextValue);
    setSeatsInput(asString);
    setFieldError(validateAddSeatsInput(asString).error);
    if (serverError) setServerError('');
  };

  const handleSubmit = async (submitEvent) => {
    submitEvent.preventDefault();
    setServerError('');

    const check = validateAddSeatsInput(seatsInput);
    if (!check.isValid) {
      setFieldError(check.error);
      return;
    }

    setFieldError('');
    setIsSubmitting(true);

    try {
      const response = await eventsApi.addSeats(event.id, check.seats);
      toast.success(
        `Added ${check.seats} seat${check.seats === 1 ? '' : 's'} to ${event.eventCode} (${response.event.seatsAvailable} available)`
      );
      await onSuccess?.(response.event);
      onClose?.();
    } catch (error) {
      const message = getApiErrorMessage(error, 'Failed to add seats.');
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
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="rounded-md border border-rule bg-subtle/50 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="neutral">{event.eventCode}</Badge>
          <span className="font-mono text-xs text-secondary tabular-nums">
            Current seats: <strong className="text-ink">{currentSeats}</strong>
          </span>
        </div>
        <h3 className="font-sans text-base font-bold text-ink">{event.name}</h3>
      </div>

      <FormErrorBanner message={serverError} />

      <div>
        <Input
          label="Seats to Add"
          name="seats"
          type="number"
          min="1"
          step="1"
          mono
          placeholder="25"
          value={seatsInput}
          onChange={(e) => handleSeatsChange(e.target.value)}
          error={fieldError}
          required
        />

        <div className="mt-2.5 flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
            Presets:
          </span>
          {SEAT_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSeatsChange(preset)}
              className={[
                'rounded-sm border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer',
                validation.seats === preset
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-rule bg-surface text-secondary hover:border-field hover:text-ink',
              ].join(' ')}
            >
              +{preset}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-md border border-rule bg-surface p-4 grid grid-cols-3 gap-3 text-center font-mono">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted">Current</p>
          <p className="mt-1 text-base font-bold tabular-nums text-ink">{currentSeats}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted">Adding</p>
          <p className="mt-1 text-base font-bold tabular-nums text-accent">
            {validation.isValid ? `+${validation.seats}` : '—'}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted">New Total</p>
          <p className="mt-1 text-base font-bold tabular-nums text-success">{projectedTotal}</p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-1">
        <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={isSubmitting}>
          <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isSubmitting ? 'Updating Capacity...' : 'Add Seats'}</span>
        </Button>
      </div>
    </form>
  );
}

export function AddSeatsModal({ event, onClose, onSuccess }) {
  return (
    <Modal
      isOpen={Boolean(event)}
      onClose={onClose}
      eyebrow={event ? `INVENTORY // ${event.eventCode}` : 'ADD SEATS'}
      title="Increment Seat Inventory"
      description="Atomically adds whole seats to remaining box-office capacity."
      size="sm"
    >
      {event && (
        <AddSeatsFormContent
          key={event.id}
          event={event}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

