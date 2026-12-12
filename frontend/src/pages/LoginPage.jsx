import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowRight, Calendar, MapPin, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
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
const PASS_AUTOPLAY_MS = 2000;

/**
 * Curated horizontal box-office passes for the editorial proof-sheet showcase.
 * Demonstrates Eventra's real-time INR ticket anatomy without cluttering the viewport.
 */
const SEASON_PASSES = [
  {
    id: 'concert',
    index: '01',
    cityCode: 'BLR',
    shortTitle: 'Deccan Analog',
    category: 'CONCERT',
    code: 'EVT-BLR-09',
    title: 'Deccan Analog Sessions',
    venue: 'Indiranagar Hall, Bengaluru',
    dateLabel: 'SAT 15 AUG · 19:30 IST',
    gate: 'GATE B · FLOOR',
    price: 1499,
    serial: 'EVT-SPECIMEN-8042',
  },
  {
    id: 'theatre',
    index: '02',
    cityCode: 'MUM',
    shortTitle: 'Colaba Clockmaker',
    category: 'THEATRE',
    code: 'EVT-MUM-14',
    title: 'The Clockmaker of Colaba',
    venue: 'Prithvi Courtyard, Mumbai',
    dateLabel: 'FRI 28 AUG · 20:00 IST',
    gate: 'ROW C · STALLS',
    price: 950,
    serial: 'EVT-SPECIMEN-3190',
  },
  {
    id: 'jazz',
    index: '03',
    cityCode: 'DEL',
    shortTitle: 'Mehrauli Quartet',
    category: 'LIVE JAZZ',
    code: 'EVT-DEL-22',
    title: 'Mehrauli Midnight Quartet',
    venue: 'One Style Mile, New Delhi',
    dateLabel: 'SUN 06 SEP · 21:00 IST',
    gate: 'LAWN · ADMIT 01',
    price: 2250,
    serial: 'EVT-SPECIMEN-6617',
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isShowcasePaused, setIsShowcasePaused] = useState(false);

  const activePass = SEASON_PASSES[activeIndex];

  // Auto-advance featured passes every 2 seconds unless hovered or reduced-motion is preferred
  useEffect(() => {
    if (instant || isShowcasePaused) return undefined;

    const timerId = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % SEASON_PASSES.length);
    }, PASS_AUTOPLAY_MS);

    return () => window.clearTimeout(timerId);
  }, [activeIndex, isShowcasePaused, instant]);

  // Subtle physical paper tilt driven by pointer position over the proof sheet
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [2.4, -2.4]), {
    stiffness: 220,
    damping: 26,
    mass: 0.6,
  });
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-2.8, 2.8]), {
    stiffness: 220,
    damping: 26,
    mass: 0.6,
  });

  const handleTicketPointerMove = (event) => {
    if (instant) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const normX = (event.clientX - rect.left) / rect.width - 0.5;
    const normY = (event.clientY - rect.top) / rect.height - 0.5;
    pointerX.set(normX);
    pointerY.set(normY);
  };

  const handleTicketPointerEnter = (event) => {
    if (event.pointerType === 'mouse') {
      setIsShowcasePaused(true);
    }
  };

  const handleTicketPointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
    setIsShowcasePaused(false);
  };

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

  // Live attendee imprint displayed on the printed stub as the user enters their email
  const trimmedEmail = form.email.trim();
  const liveHolderLabel = trimmedEmail ? trimmedEmail.toUpperCase() : 'AWAITING SIGN-IN';

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Compact Global Auth Masthead (uses AuthTopBar's built-in bottom hairline—no double rules) */}
      <div className="mx-auto w-full max-w-7xl px-4 pt-5 sm:px-8 lg:pt-6">
        <AuthTopBar routeStamp="BOX OFFICE // SIGN IN" />
      </div>

      {/* Main Single-Viewport Architectural Broadsheet */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 lg:py-8 flex items-center">
        <motion.div
          initial={instant ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: instant ? 0 : 0.42, ease: TICKET_EASE }}
          className="w-full grid lg:grid-cols-12 rounded-md border border-rule bg-surface overflow-hidden"
        >
          {/* LEFT STAGE (7/12): Editorial Box-Office Showcase & Press-Proof Horizontal Ticket */}
          <section className="lg:col-span-7 bg-subtle/45 border-b lg:border-b-0 lg:border-r border-rule p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-7">
            {/* Top Editorial Masthead */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                  SEASON 26 · LIVE BOX OFFICE
                </span>
                <span className="tabular-nums">INR (₹) · IST</span>
              </div>

              <h1 className="mt-5 font-display text-[clamp(2rem,3.6vw,3.15rem)] font-bold leading-[1.03] tracking-tight text-ink">
                Every seat,
                <br />
                <span className="text-accent">accounted for.</span>
              </h1>

              <p className="mt-3 max-w-md text-sm text-secondary leading-relaxed">
                Atomic seat inventory, price-locked INR receipts, and transparent refund tracking in
                one continuous ledger.
              </p>
            </div>

            {/* Centerpiece: Press-Proof Horizontal Ticket framed by lithograph crop marks */}
            <div
              onPointerEnter={handleTicketPointerEnter}
              onPointerMove={handleTicketPointerMove}
              onPointerLeave={handleTicketPointerLeave}
              className="relative px-2.5 py-2.5 sm:px-3.5 sm:py-3.5"
              style={{ perspective: 1100 }}
            >
              {/* Crisp Print Registration Crop Marks */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 h-3 w-3 border-t border-l border-field/60"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-0 h-3 w-3 border-t border-r border-field/60"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 h-3 w-3 border-b border-l border-field/60"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-0 h-3 w-3 border-b border-r border-field/60"
              />

              <motion.div
                style={instant ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.article
                    key={activePass.id}
                    initial={instant ? false : { opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={instant ? { opacity: 0 } : { opacity: 0, x: 12 }}
                    transition={{ duration: instant ? 0 : 0.28, ease: STAMP_EASE }}
                    className="ticket-surface rounded-sm overflow-hidden"
                  >
                    {/* Upper Horizontal Ticket Split (Event Details | Printed Price Stub) */}
                    <div className="grid sm:grid-cols-12">
                      {/* Left 8 Cols: Event Identity & Schedule */}
                      <div className="sm:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <Badge tone="accent">{activePass.category}</Badge>
                            <span className="font-mono text-[11px] font-semibold tracking-wider text-muted tabular-nums">
                              {activePass.code}
                            </span>
                          </div>

                          <h2 className="mt-3.5 font-display text-xl sm:text-[1.45rem] font-bold leading-tight tracking-tight text-ink">
                            {activePass.title}
                          </h2>
                        </div>

                        <div className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[11px] text-secondary">
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                            {activePass.venue}
                          </span>
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Calendar
                              className="h-3.5 w-3.5 text-accent shrink-0"
                              aria-hidden="true"
                            />
                            {activePass.dateLabel}
                          </span>
                        </div>
                      </div>

                      {/* Right 4 Cols: Printed Face-Value & Gate Stub */}
                      <div className="sm:col-span-4 border-t sm:border-t-0 sm:border-l border-rule bg-subtle/40 px-5 py-4 sm:p-6 flex flex-row sm:flex-col items-center sm:items-end justify-between gap-3">
                        <div className="sm:text-right">
                          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                            Face Value
                          </p>
                          <p className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-ink">
                            {formatINR(activePass.price)}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                            Section
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] font-semibold tabular-nums text-ink">
                            {activePass.gate}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Perforated Ticket Footer (.ticket-divider adds physical notched perforation) */}
                    <div className="ticket-divider bg-subtle/50 px-5 sm:px-6 py-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <span className="text-muted shrink-0">HOLDER //</span>
                          <span
                            className={`truncate max-w-[180px] sm:max-w-[240px] font-semibold transition-colors ${
                              trimmedEmail ? 'text-ink' : 'text-muted'
                            }`}
                          >
                            {liveHolderLabel}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-success font-semibold shrink-0">
                          <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                          ATOMIC LOCK
                        </span>
                      </div>

                      <div className="border-t border-rule/80 pt-2.5">
                        <TicketBarcode serial={activePass.serial} />
                      </div>
                    </div>
                  </motion.article>
                </AnimatePresence>
              </motion.div>
            </div>

            {/* Bottom Swiss Schedule Index Rail (interactive specimen switcher, zero pill clutter) */}
            <div
              role="tablist"
              aria-label="Inspect featured season passes"
              className="grid grid-cols-3 border-t border-rule"
            >
              {SEASON_PASSES.map((pass, index) => {
                const isSelected = index === activeIndex;
                return (
                  <button
                    key={pass.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveIndex(index)}
                    className={`group relative pt-3.5 pb-1 pr-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
                      index > 0 ? 'pl-3 border-l border-rule/70' : ''
                    }`}
                  >
                    {/* Active hairline progress indicator synced to the 2-second carousel cycle */}
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-px left-0 right-0 h-[2px] bg-accent/25 overflow-hidden"
                      >
                        <motion.span
                          key={`${pass.id}-${isShowcasePaused ? 'paused' : 'live'}`}
                          initial={instant || isShowcasePaused ? { scaleX: 1 } : { scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={
                            instant || isShowcasePaused
                              ? { duration: 0 }
                              : { duration: PASS_AUTOPLAY_MS / 1000, ease: 'linear' }
                          }
                          style={{ transformOrigin: '0% 50%' }}
                          className="block h-full w-full bg-accent"
                        />
                      </span>
                    )}

                    <div className="flex items-center justify-between gap-1 font-mono text-[10px] uppercase tracking-[0.14em]">
                      <span
                        className={
                          isSelected
                            ? 'text-accent font-semibold tabular-nums'
                            : 'text-muted group-hover:text-secondary tabular-nums'
                        }
                      >
                        {pass.index} · {pass.cityCode}
                      </span>
                      <span className="hidden sm:inline font-mono text-[10px] tabular-nums text-muted">
                        {formatINR(pass.price)}
                      </span>
                    </div>

                    <p
                      className={`mt-1 truncate text-xs font-sans transition-colors ${
                        isSelected
                          ? 'font-semibold text-ink'
                          : 'font-medium text-secondary group-hover:text-ink'
                      }`}
                    >
                      {pass.shortTitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* RIGHT STUDIO (5/12): Serene, High-Craft Box-Office Sign-In Counter */}
          <section
            aria-label="Sign in to Eventra"
            className="lg:col-span-5 bg-surface p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-8"
          >
            {/* Minimal Counter Telemetry Line */}
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
              <span>COUNTER 01</span>
              <span aria-live="polite" className="inline-flex items-center gap-2 tabular-nums">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isSubmitting ? 'bg-accent animate-pulse' : 'bg-success'
                  }`}
                  aria-hidden="true"
                />
                {isSubmitting ? 'VERIFYING' : 'ADMITTING'}
              </span>
            </div>

            {/* Centered Credential Form Studio */}
            <div className="my-auto py-2">
              <h2 className="font-display text-[1.85rem] sm:text-[2.1rem] font-bold leading-[1.08] tracking-tight text-ink">
                Sign in to Eventra
              </h2>
              <p className="mt-2 text-sm text-secondary leading-relaxed">
                Enter your registered email and password to unlock live booking access.
              </p>

              <form noValidate onSubmit={handleSubmit} className="mt-7 space-y-5">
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

                <div className="pt-1">
                  <Button
                    type="submit"
                    fullWidth
                    size="lg"
                    loading={isSubmitting}
                    className="group cursor-pointer"
                  >
                    <span>
                      {isSubmitting ? 'Verifying Credentials...' : 'Sign In to Box Office'}
                    </span>
                    {!isSubmitting && (
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </Button>
                </div>
              </form>

              <p className="mt-5 inline-flex items-center gap-2 font-mono text-[11px] text-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-success shrink-0" aria-hidden="true" />
                <span>Rotating session token · Price-locked INR ledger</span>
              </p>
            </div>

            {/* Clean Typographic Registration Link */}
            <div className="border-t border-rule pt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-secondary">First visit to Eventra?</span>
              <Link
                to="/register"
                state={{ from: location.state?.from }}
                className="group inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-accent hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-xs"
              >
                <span>Issue Attendee Pass</span>
                <span
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>
            </div>
          </section>
        </motion.div>
      </main>
    </div>
  );
}