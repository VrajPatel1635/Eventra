import { CalendarPlus, Pencil } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '../../api/client.js';
import { eventsApi } from '../../api/events.api.js';
import { EVENT_CATEGORY_OPTIONS } from '../../utils/constants.js';
import { toDateTimeLocalValue } from '../../utils/formatters.js';
import { extractApiFieldErrors, validateEventForm } from '../../utils/validators.js';
import { FormErrorBanner } from '../auth/AuthChrome.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
import { Modal } from '../ui/Modal.jsx';

const buildInitialFormState = (event) => ({
  eventCode: event?.eventCode ?? '',
  name: event?.name ?? '',
  venue: event?.venue ?? '',
  category: event?.category ?? EVENT_CATEGORY_OPTIONS[0].value,
  dateTime: event?.dateTime ? toDateTimeLocalValue(event.dateTime) : '',
  ticketPrice: event ? String(event.ticketPrice ?? 0) : '',
  seatsAvailable: event ? String(event.seatsAvailable ?? 0) : '',
});

function EventFormContent({ event, onClose, onSuccess }) {
  const isEditing = Boolean(event);
  const [form, setForm] = useState(() => buildInitialFormState(event));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFieldChange = (field) => (inputEvent) => {
    const value = inputEvent.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (serverError) {
      setServerError('');
    }
  };

  const handleSubmit = async (submitEvent) => {
    submitEvent.preventDefault();
    setServerError('');

    const { errors: validationErrors, isValid, values } = validateEventForm(form);
    if (!isValid) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const response = isEditing
        ? await eventsApi.updateEvent(event.id, values)
        : await eventsApi.createEvent(values);

      const saved = response.event;
      toast.success(
        isEditing
          ? `Updated ${saved.eventCode} · ${saved.name}`
          : `Created ${saved.eventCode} · ${saved.name}`
      );
      await onSuccess?.(saved);
      onClose?.();
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        isEditing ? 'Failed to update event.' : 'Failed to create event.'
      );
      const apiFieldErrors = extractApiFieldErrors(error);

      if (error?.response?.status === 409 && /code/i.test(message) && !apiFieldErrors.eventCode) {
        apiFieldErrors.eventCode = message;
      }

      if (Object.keys(apiFieldErrors).length > 0) {
        setErrors(apiFieldErrors);
      }

      setServerError(message);
      toast.error(message);

      if (error?.response?.status === 409 && !/code/i.test(message)) {
        onSuccess?.();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <FormErrorBanner message={serverError} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Event Code"
          name="eventCode"
          type="text"
          mono
          placeholder="EVT-2027"
          hint={errors.eventCode ? undefined : 'Normalized to uppercase automatically'}
          value={form.eventCode}
          onChange={handleFieldChange('eventCode')}
          error={errors.eventCode}
          inputClassName="uppercase"
          required
        />

        <div className="min-w-0 flex flex-col gap-1.5">
          <label
            htmlFor="admin-event-category"
            className="font-mono text-[11px] font-semibold uppercase tracking-wider text-secondary"
          >
            Category
            <span className="ml-1 text-accent" aria-hidden="true">
              *
            </span>
          </label>
          <select
            id="admin-event-category"
            name="category"
            value={form.category}
            onChange={handleFieldChange('category')}
            className="h-10 w-full rounded-md border border-field bg-surface px-3 text-sm text-ink cursor-pointer focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          >
            {EVENT_CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.category && (
            <p role="alert" className="text-xs font-medium text-danger">
              {errors.category}
            </p>
          )}
        </div>
      </div>

      <Input
        label="Event Name"
        name="name"
        type="text"
        placeholder="Deccan Analog Sessions"
        value={form.name}
        onChange={handleFieldChange('name')}
        error={errors.name}
        required
      />

      <Input
        label="Venue"
        name="venue"
        type="text"
        placeholder="Indiranagar Loft, Bengaluru"
        value={form.venue}
        onChange={handleFieldChange('venue')}
        error={errors.venue}
        required
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="min-w-0 sm:col-span-3 md:col-span-1">
          <Input
            label="Show Date & Time"
            name="dateTime"
            type="datetime-local"
            mono
            value={form.dateTime}
            onChange={handleFieldChange('dateTime')}
            error={errors.dateTime}
            inputClassName="cursor-pointer"
            required
          />
        </div>

        <Input
          label="Ticket Price (INR)"
          name="ticketPrice"
          type="number"
          min="0"
          step="any"
          mono
          placeholder="1499"
          prefix={<span className="font-mono text-xs font-bold text-secondary">₹</span>}
          value={form.ticketPrice}
          onChange={handleFieldChange('ticketPrice')}
          error={errors.ticketPrice}
          required
        />

        <Input
          label="Seats Available"
          name="seatsAvailable"
          type="number"
          min="0"
          step="1"
          mono
          placeholder="120"
          value={form.seatsAvailable}
          onChange={handleFieldChange('seatsAvailable')}
          error={errors.seatsAvailable}
          required
        />
      </div>

      <div className="flex items-center justify-end gap-3 pt-2 border-t border-rule">
        <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={isSubmitting}>
          {isEditing ? (
            <>
              <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isSubmitting ? 'Saving Changes...' : 'Save Changes'}</span>
            </>
          ) : (
            <>
              <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isSubmitting ? 'Publishing Event...' : 'Publish Event'}</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

export function EventFormModal({ isOpen, event, onClose, onSuccess }) {
  const isEditing = Boolean(event);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      eyebrow={isEditing ? `EDIT EVENT // ${event.eventCode}` : 'NEW SCHEDULE // CREATE'}
      title={isEditing ? 'Update Event Details' : 'Publish New Event'}
      description={
        isEditing
          ? 'Adjust pricing, schedule, venue, or capacity. Existing booking totals remain INR-locked.'
          : 'Create a scheduled box-office listing with unique uppercase event code and INR face value.'
      }
      size="lg"
    >
      {isOpen && (
        <EventFormContent
          key={event?.id || 'create'}
          event={event}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

