import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { getApiErrorMessage } from '../api/client.js';
import {
  AuthTopBar,
  FormErrorBanner,
  PasswordInput,
  TicketBarcode,
} from '../components/auth/AuthChrome.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Input } from '../components/ui/Input.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  extractApiFieldErrors,
  PASSWORD_MIN_LENGTH,
  resolveAuthRedirectTarget,
  validateRegisterForm,
} from '../utils/validators.js';

const TICKET_EASE = [0.22, 1, 0.36, 1];
const STAMP_EASE = [0.16, 1, 0.3, 1];

const ISSUANCE_LEDGER_NOTES = [
  {
    index: '01',
    title: 'Atomic Seat Reservation',
    detail: 'Ticket quantities lock cleanly inside MongoDB so capacity never oversells under load.',
  },
  {
    index: '02',
    title: 'Price-Locked INR Receipts',
    detail: 'Every booking snapshots face value in ₹ INR at checkout, unaffected by later price edits.',
  },
  {
    index: '03',
    title: 'Pre-Start Cancellation & Refunds',
    detail: 'Cancel eligible tickets before showtime with transparent 3-state refund tracking.',
  },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTarget = resolveAuthRedirectTarget(location.state?.from);

  const handleFieldChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (serverError) {
      setServerError('');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');

    const { errors: validationErrors, isValid, values } = validateRegisterForm(form);
    if (!isValid) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const createdUser = await register(values);
      toast.success(`Pass issued! Welcome to Eventra, ${createdUser.name}`);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      const apiFields = extractApiFieldErrors(err);
      if (Object.keys(apiFields).length > 0) {
        setErrors(apiFields);
      }
      setServerError(
        getApiErrorMessage(err, 'Unable to complete registration. Please check your details.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const passHolderDisplay = form.name.trim() || 'Attendee Pass Holder';
  const passEmailDisplay = form.email.trim().toLowerCase() || 'pending@eventra.local';
  const meetsPasswordLength = form.password.length >= PASSWORD_MIN_LENGTH;

  return (
    <div className="min-h-screen bg-canvas text-ink px-4 py-8 sm:px-8 lg:py-10">
      <div className="mx-auto max-w-6xl">
        <AuthTopBar routeStamp="NEW PASS // REGISTRATION" />

        <main className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
          <motion.section
            initial={{ opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.34, ease: TICKET_EASE }}
            className="lg:col-span-5 ticket-surface rounded-md overflow-hidden order-2 lg:order-1"
          >
            <div className="p-6 sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="accent">ISSUE PASS // REGISTER</Badge>
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  ROLE: USER
                </span>
              </div>

              <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink">
                Create your attendee pass
              </h1>
              <p className="mt-1 text-sm text-secondary">
                Register once to discover upcoming shows, book tickets, and track your passes.
              </p>

              <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
                <FormErrorBanner message={serverError} />

                <Input
                  label="Full name"
                  name="name"
                  type="text"
                  placeholder="Priya Nair"
                  autoComplete="name"
                  value={form.name}
                  onChange={handleFieldChange('name')}
                  error={errors.name}
                  required
                />

                <Input
                  label="Email address"
                  name="email"
                  type="email"
                  placeholder="priya@eventra.local"
                  autoComplete="email"
                  value={form.email}
                  onChange={handleFieldChange('email')}
                  error={errors.email}
                  required
                />

                <PasswordInput
                  label="Create password"
                  name="password"
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={handleFieldChange('password')}
                  error={errors.password}
                  hint={
                    errors.password
                      ? undefined
                      : `${form.password.length}/${PASSWORD_MIN_LENGTH}+ characters required`
                  }
                  required
                />

                <div className="pt-2">
                  <Button type="submit" fullWidth size="lg" loading={isSubmitting}>
                    {isSubmitting ? 'Issuing Pass...' : 'Create Attendee Account'}
                    {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  </Button>
                </div>
              </form>
            </div>

            <div className="ticket-divider bg-subtle/50 px-6 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-secondary">Already holding a pass?</span>
              <Link
                to="/login"
                state={{ from: location.state?.from }}
                className="font-mono text-xs font-semibold uppercase tracking-wider text-accent hover:underline cursor-pointer"
              >
                Sign In Instead →
              </Link>
            </div>
          </motion.section>

          <section className="lg:col-span-7 space-y-6 order-1 lg:order-2">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.04, ease: TICKET_EASE }}
            >
              <Badge tone="neutral" dot>
                ATTENDEE ONBOARDING
              </Badge>
              <h2 className="mt-4 font-display text-[clamp(2rem,4.4vw,3.2rem)] font-extrabold leading-[1.06] tracking-tight text-ink">
                One ledger for every ticket you hold.
              </h2>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: 0.08, ease: STAMP_EASE }}
              className="ticket-surface rounded-md overflow-hidden"
            >
              <div className="px-6 py-5 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">
                    LIVE PASS PREVIEW
                  </p>
                  <p className="mt-1 font-display text-xl font-bold tracking-tight text-ink truncate">
                    {passHolderDisplay}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-secondary truncate">
                    {passEmailDisplay}
                  </p>
                </div>

                <Badge tone={meetsPasswordLength ? 'success' : 'warning'} dot>
                  {meetsPasswordLength ? 'PASS KEY VALID' : 'KEY PENDING'}
                </Badge>
              </div>

              <div className="ticket-divider bg-subtle/40 px-6 py-4">
                <TicketBarcode serial="EVT-NEW-ATTENDEE" />
              </div>
            </motion.div>

            <div className="border-t border-rule">
              {ISSUANCE_LEDGER_NOTES.map((item) => (
                <div
                  key={item.index}
                  className="flex items-start gap-4 border-b border-rule py-3.5 text-sm"
                >
                  <span className="font-mono text-xs font-bold text-accent tabular-nums pt-0.5">
                    {item.index}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" aria-hidden="true" />
                      <h3 className="font-semibold text-ink">{item.title}</h3>
                    </div>
                    <p className="mt-1 text-secondary leading-relaxed">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
