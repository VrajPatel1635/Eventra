import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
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

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);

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

  // Live credential engraving state derived directly from user input
  const trimmedName = form.name.trim();
  const trimmedEmail = form.email.trim().toLowerCase();
  const passHolderDisplay = trimmedName || 'Attendee Pass Holder';
  const passEmailDisplay = trimmedEmail || 'unassigned@eventra.local';

  const initials = trimmedName
    ? trimmedName
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('')
    : 'EA';

  const serialTag = trimmedName
    ? trimmedName
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 4)
        .padEnd(4, 'X')
    : '2026';

  const hasValidName = trimmedName.length >= 2;
  const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
  const meetsPasswordLength = form.password.length >= PASSWORD_MIN_LENGTH;
  const completedGates = [hasValidName, hasValidEmail, meetsPasswordLength].filter(Boolean).length;
  const isPassReady = completedGates === 3;

  const pressChecklist = [
    {
      step: '01',
      label: 'Holder Identity',
      status: hasValidName ? trimmedName : 'Awaiting full name',
      done: hasValidName,
    },
    {
      step: '02',
      label: 'Receipt Dispatch',
      status: hasValidEmail ? trimmedEmail : 'Awaiting valid email',
      done: hasValidEmail,
    },
    {
      step: '03',
      label: 'Passkey Seal',
      status: meetsPasswordLength
        ? `${form.password.length} chars · Sealed`
        : `${form.password.length}/${PASSWORD_MIN_LENGTH}+ chars required`,
      done: meetsPasswordLength,
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Compact Auth Masthead (uses AuthTopBar's built-in bottom hairline) */}
      <div className="mx-auto w-full max-w-7xl px-4 pt-5 sm:px-8 lg:pt-6">
        <AuthTopBar routeStamp="NEW PASS // REGISTRATION" />
      </div>

      {/* Main Single-Viewport Broadsheet Frame (Reversed 5/7 Split vs. LoginPage) */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 lg:py-8 flex items-center">
        <motion.div
          initial={instant ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: instant ? 0 : 0.42, ease: TICKET_EASE }}
          className="w-full grid lg:grid-cols-12 rounded-md border border-rule bg-surface overflow-hidden"
        >
          {/* LEFT STUDIO (5/12): Crisp Credential Issuance Form */}
          <section
            aria-label="Create your attendee pass"
            className="lg:col-span-5 bg-surface border-b lg:border-b-0 lg:border-r border-rule p-6 sm:p-9 lg:p-10 flex flex-col justify-between gap-6"
          >
            {/* Issuance Counter Header */}
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
              <span>ISSUANCE DESK 02</span>
              <span aria-live="polite" className="inline-flex items-center gap-2 tabular-nums">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isSubmitting
                      ? 'bg-accent animate-pulse'
                      : isPassReady
                        ? 'bg-success'
                        : 'bg-warning'
                  }`}
                  aria-hidden="true"
                />
                {isSubmitting ? 'MINTING' : `${completedGates}/3 VERIFIED`}
              </span>
            </div>

            {/* Form Body */}
            <div className="my-auto">
              <h1 className="font-display text-[1.8rem] sm:text-[2.05rem] font-bold leading-[1.08] tracking-tight text-ink">
                Create your attendee pass
              </h1>
              <p className="mt-2 text-sm text-secondary leading-relaxed">
                Register once to reserve seats atomically, receive price-locked INR receipts, and
                manage passes.
              </p>

              <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
                <AnimatePresence initial={false}>
                  {serverError ? (
                    <motion.div
                      key="server-error"
                      initial={instant ? false : { opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={instant ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: instant ? 0 : 0.2, ease: TICKET_EASE }}
                    >
                      <FormErrorBanner message={serverError} />
                    </motion.div>
                  ) : null}
                </AnimatePresence>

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

                <div className="space-y-2">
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

                  {/* Tactile 3-Segment Passkey Readiness Meter */}
                  <div
                    aria-hidden="true"
                    className="grid grid-cols-3 gap-1.5 pt-0.5"
                  >
                    {[1, 2, 3].map((segment) => {
                      const threshold = segment === 1 ? 1 : segment === 2 ? 4 : PASSWORD_MIN_LENGTH;
                      const active = form.password.length >= threshold;
                      return (
                        <span
                          key={segment}
                          className={`h-1 rounded-xs transition-colors duration-200 ${
                            active
                              ? meetsPasswordLength
                                ? 'bg-success'
                                : 'bg-accent'
                              : 'bg-rule'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="pt-1.5">
                  <Button
                    type="submit"
                    fullWidth
                    size="lg"
                    loading={isSubmitting}
                    className="group cursor-pointer"
                  >
                    <span>{isSubmitting ? 'Issuing Pass...' : 'Create Attendee Account'}</span>
                    {!isSubmitting && (
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </Button>
                </div>
              </form>
            </div>

            {/* Clean Typographic Switch to Sign In */}
            <div className="border-t border-rule pt-4.5 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-secondary">Already holding a pass?</span>
              <Link
                to="/login"
                state={{ from: location.state?.from }}
                className="group inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-accent hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-xs"
              >
                <span>Sign In Instead</span>
                <span
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>
            </div>
          </section>

          {/* RIGHT PRESS STAGE (7/12): Live Die-Cut Attendee Credential & Press-Check Rail */}
          <section className="lg:col-span-7 bg-subtle/45 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-7">
            {/* Editorial Masthead */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                  ATTENDEE ONBOARDING · SEASON 26
                </span>
                <span>ROLE // USER</span>
              </div>

              <h2 className="mt-4 font-display text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold leading-[1.04] tracking-tight text-ink">
                One ledger for
                <br />
                <span className="text-accent">every ticket you hold.</span>
              </h2>
            </div>

            {/* Centerpiece: Vertical Die-Cut Attendee Pass + Live Press-Check Rail */}
            <div className="grid md:grid-cols-12 gap-6 items-stretch">
              {/* Vertical Die-Cut Attendee Pass (7 cols) */}
              <motion.article
                initial={instant ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: instant ? 0 : 0.36, delay: instant ? 0 : 0.06, ease: STAMP_EASE }}
                aria-label="Live attendee pass preview"
                className="md:col-span-7 ticket-surface rounded-md overflow-hidden flex flex-col justify-between"
              >
                {/* Top Credential Header with Physical Lanyard Slot Die-Cut */}
                <div className="border-b border-rule bg-subtle/50 px-5 pt-3 pb-3">
                  {/* Die-cut lanyard slot */}
                  <div className="flex justify-center pb-2.5" aria-hidden="true">
                    <span className="h-2 w-12 rounded-full border border-rule bg-canvas" />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                      EVENTRA // PASS FOLIO
                    </span>
                    <motion.div
                      key={isPassReady ? 'ready' : 'draft'}
                      initial={instant ? false : { scale: 0.94, opacity: 0.8 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: instant ? 0 : 0.22, ease: STAMP_EASE }}
                    >
                      <Badge tone={isPassReady ? 'success' : 'warning'} dot>
                        {isPassReady ? 'READY TO MINT' : 'DRAFTING'}
                      </Badge>
                    </motion.div>
                  </div>
                </div>

                {/* Engraved Holder Identity & Monogram Crest */}
                <div className="p-5 sm:p-6 space-y-5">
                  <div className="flex items-center gap-4">
                    {/* Typographic Monogram Crest */}
                    <div
                      aria-hidden="true"
                      className={`h-13 w-13 shrink-0 rounded-sm border flex items-center justify-center font-display text-lg font-bold tracking-tight transition-colors duration-200 ${
                        hasValidName
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-rule bg-subtle/60 text-muted'
                      }`}
                    >
                      {initials}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                        ISSUED TO
                      </p>
                      <p className="mt-0.5 font-display text-xl font-bold tracking-tight text-ink truncate">
                        {passHolderDisplay}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-secondary truncate">
                        {passEmailDisplay}
                      </p>
                    </div>
                  </div>

                  {/* Three-Column Ledger Privileges */}
                  <div className="grid grid-cols-3 border-y border-rule py-3 text-left">
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                        Currency
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-ink">
                        INR (₹)
                      </p>
                    </div>
                    <div className="border-l border-rule pl-3">
                      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                        Booking
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-bold text-ink">Atomic</p>
                    </div>
                    <div className="border-l border-rule pl-3">
                      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                        Refunds
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-bold text-ink">3-State</p>
                    </div>
                  </div>
                </div>

                {/* Perforated Barcode Stub Footer */}
                <div className="ticket-divider bg-subtle/45 px-5 py-3.5">
                  <TicketBarcode serial={`EVT-PASS-${serialTag}`} />
                </div>
              </motion.article>

              {/* Live Press-Check & Ledger Terms Rail (5 cols) */}
              <div className="md:col-span-5 flex flex-col justify-between gap-5">
                <div className="rounded-md border border-rule bg-surface p-4 sm:p-5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                    LIVE PRESS CHECK
                  </p>

                  <ul className="mt-3.5 divide-y divide-rule">
                    {pressChecklist.map((gate) => (
                      <li
                        key={gate.step}
                        className="py-3 first:pt-0 last:pb-0 flex items-start gap-3"
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 h-4 w-4 shrink-0 rounded-xs border flex items-center justify-center font-mono text-[9px] font-bold transition-colors duration-200 ${
                            gate.done
                              ? 'border-success bg-success text-canvas'
                              : 'border-rule bg-subtle/60 text-muted'
                          }`}
                        >
                          {gate.done ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : gate.step}
                        </span>

                        <div className="min-w-0 flex-1">
                          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                            {gate.label}
                          </p>
                          <p
                            className={`mt-0.5 font-mono text-[11px] truncate transition-colors ${
                              gate.done ? 'text-success font-medium' : 'text-muted'
                            }`}
                          >
                            {gate.status}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Concise Architectural Ledger Pledge */}
                <div className="border-t border-rule pt-4 space-y-2.5">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                    <ShieldCheck className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                    <span>PRICE-LOCKED RECEIPTS</span>
                  </div>
                  <p className="text-xs text-secondary leading-relaxed">
                    Every reservation snapshots your ₹ INR face value at checkout and supports
                    pre-showtime self-cancellation with live refund status tracking.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </motion.div>
      </main>
    </div>
  );
}