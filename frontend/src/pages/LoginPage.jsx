import { motion } from 'framer-motion';
import { ArrowRight, Calendar, MapPin, ShieldCheck } from 'lucide-react';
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
import { formatINR } from '../utils/formatters.js';
import {
  extractApiFieldErrors,
  getDefaultRouteForRole,
  resolveAuthRedirectTarget,
  validateLoginForm,
} from '../utils/validators.js';

const TICKET_EASE = [0.22, 1, 0.36, 1];
const STAMP_EASE = [0.16, 1, 0.3, 1];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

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

    const { errors: validationErrors, isValid, values } = validateLoginForm(form);
    if (!isValid) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const signedInUser = await login(values);
      const fallbackRoute = getDefaultRouteForRole(signedInUser.role);
      const redirectTarget = resolveAuthRedirectTarget(location.state?.from, fallbackRoute);
      toast.success(`Welcome back, ${signedInUser.name}`);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      const apiFields = extractApiFieldErrors(err);
      if (Object.keys(apiFields).length > 0) {
        setErrors(apiFields);
      }
      setServerError(getApiErrorMessage(err, 'Unable to sign in. Please verify your credentials.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink px-4 py-8 sm:px-8 lg:py-10">
      <div className="mx-auto max-w-6xl">
        <AuthTopBar routeStamp="BOX OFFICE // SIGN IN" />

        <main className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
          <section className="lg:col-span-7 flex flex-col justify-between gap-8">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: TICKET_EASE }}
            >
              <Badge tone="neutral" dot>
                VERIFIED PASS LEDGER
              </Badge>
              <h1 className="mt-4 font-display text-[clamp(2.25rem,5vw,3.6rem)] font-extrabold leading-[1.03] tracking-tight text-ink">
                Step back to the box office.
              </h1>
              <p className="mt-4 max-w-xl text-base text-secondary leading-relaxed">
                Reserve seats in real time with price-locked INR receipts, inspect live event
                availability, and manage cancellations in one continuous ledger.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.07, ease: STAMP_EASE }}
              className="ticket-surface max-w-xl rounded-md overflow-hidden lg:-mr-2"
            >
              <div className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Badge tone="accent">CONCERT</Badge>
                    <span className="font-mono text-xs font-semibold text-muted tabular-nums">
                      CODE // EVT-BLR-09
                    </span>
                  </div>
                  <Badge tone="success" dot>
                    ATOMIC INVENTORY
                  </Badge>
                </div>

                <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink">
                  Deccan Analog Sessions
                </h2>

                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-secondary font-mono">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    Indiranagar Hall, Bengaluru
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    SAT 15 AUG · 19:30 IST
                  </span>
                </div>
              </div>

              <div className="ticket-divider bg-subtle/45 px-6 py-4 space-y-4">
                <div className="grid grid-cols-3 gap-4 text-xs">
                  <div>
                    <p className="font-mono uppercase tracking-wider text-muted">Face Value</p>
                    <p className="mt-1 font-mono text-base font-bold tabular-nums text-ink">
                      {formatINR(1499)}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono uppercase tracking-wider text-muted">Currency</p>
                    <p className="mt-1 font-mono text-base font-bold text-ink">INR</p>
                  </div>
                  <div>
                    <p className="font-mono uppercase tracking-wider text-muted">Session</p>
                    <p className="mt-1 inline-flex items-center gap-1 font-mono text-sm font-semibold text-success">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Rotating
                    </p>
                  </div>
                </div>

                <div className="border-t border-rule pt-3">
                  <TicketBarcode serial="EVT-SPECIMEN-8042" />
                </div>
              </div>
            </motion.div>
          </section>

          <motion.section
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.34, delay: 0.04, ease: TICKET_EASE }}
            className="lg:col-span-5 ticket-surface rounded-md overflow-hidden"
          >
            <div className="p-6 sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="accent">ADMIT // SIGN IN</Badge>
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  DOOR 01
                </span>
              </div>

              <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink">
                Sign in to Eventra
              </h2>
              <p className="mt-1 text-sm text-secondary">
                Enter your registered email and password to unlock booking access.
              </p>

              <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
                <FormErrorBanner message={serverError} />

                <Input
                  label="Email address"
                  name="email"
                  type="email"
                  placeholder="you@eventra.local"
                  autoComplete="email"
                  value={form.email}
                  onChange={handleFieldChange('email')}
                  error={errors.email}
                  required
                />

                <PasswordInput
                  label="Password"
                  name="password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={form.password}
                  onChange={handleFieldChange('password')}
                  error={errors.password}
                  required
                />

                <div className="pt-2">
                  <Button type="submit" fullWidth size="lg" loading={isSubmitting}>
                    {isSubmitting ? 'Verifying Credentials...' : 'Sign In to Box Office'}
                    {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  </Button>
                </div>
              </form>
            </div>

            <div className="ticket-divider bg-subtle/50 px-6 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-secondary">First visit to Eventra?</span>
              <Link
                to="/register"
                state={{ from: location.state?.from }}
                className="font-mono text-xs font-semibold uppercase tracking-wider text-accent hover:underline cursor-pointer"
              >
                Issue Attendee Pass →
              </Link>
            </div>
          </motion.section>
        </main>
      </div>
    </div>
  );
}
