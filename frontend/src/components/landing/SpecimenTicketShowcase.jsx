import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Calendar, MapPin, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatINR } from '../../utils/formatters.js';
import { TicketBarcode } from '../auth/AuthChrome.jsx';
import { Badge } from '../ui/Badge.jsx';

const STAMP_EASE = [0.16, 1, 0.3, 1];
const AUTOPLAY_INTERVAL_MS = 2800;

const SPECIMEN_TABS = [
  {
    id: 'concert',
    tabLabel: 'Concert',
    category: 'CONCERT',
    eventCode: 'EVT-BLR-09',
    name: 'Deccan Analog Sessions',
    venue: 'Indiranagar Hall, Bengaluru',
    dateLabel: 'SAT, 15 AUG · 07:30 PM',
    seatsLeft: 42,
    availabilityLabel: 'Available',
    availabilityTone: 'success',
    priceInr: 1499,
    serial: 'EVT-2026-BLR09',
  },
  {
    id: 'conference',
    tabLabel: 'Conference',
    category: 'CONFERENCE',
    eventCode: 'EVT-HYD-14',
    name: 'Distributed Systems India',
    venue: 'HITEX Forum, Hyderabad',
    dateLabel: 'THU, 20 AUG · 09:30 AM',
    seatsLeft: 8,
    availabilityLabel: 'Limited',
    availabilityTone: 'warning',
    priceInr: 2500,
    serial: 'EVT-2026-HYD14',
  },
  {
    id: 'theatre',
    tabLabel: 'Theatre',
    category: 'THEATRE',
    eventCode: 'EVT-MUM-22',
    name: 'The Clockmaker of Colaba',
    venue: 'Prithvi Courtyard, Mumbai',
    dateLabel: 'FRI, 28 AUG · 08:00 PM',
    seatsLeft: 19,
    availabilityLabel: 'Available',
    availabilityTone: 'success',
    priceInr: 850,
    serial: 'EVT-2026-MUM22',
  },
  {
    id: 'sports',
    tabLabel: 'Sports',
    category: 'SPORTS',
    eventCode: 'EVT-DEL-07',
    name: 'Capital Floodlight Finals',
    venue: 'Nehru Athletics Oval, New Delhi',
    dateLabel: 'SUN, 06 SEP · 06:45 PM',
    seatsLeft: 6,
    availabilityLabel: 'Limited',
    availabilityTone: 'warning',
    priceInr: 1200,
    serial: 'EVT-2026-DEL07',
  },
];

export function SpecimenTicketShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);

  const specimen = SPECIMEN_TABS[activeIndex] ?? SPECIMEN_TABS[0];

  useEffect(() => {
    if (instant || isPaused) return undefined;

    const timerId = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % SPECIMEN_TABS.length);
    }, AUTOPLAY_INTERVAL_MS);

    return () => window.clearTimeout(timerId);
  }, [activeIndex, isPaused, instant]);

  return (
    <div
      id="specimen"
      className="space-y-3.5"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsPaused(false);
        }
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              instant || isPaused ? 'bg-muted' : 'bg-accent animate-pulse'
            }`}
          />
          <span>{isPaused && !instant ? 'PASS SPECIMEN · PAUSED' : 'INTERACTIVE PASS SPECIMEN'}</span>
        </span>

        <div
          role="tablist"
          aria-label="Preview ticket categories"
          className="inline-flex flex-wrap items-center gap-1 rounded-md border border-rule bg-surface p-1"
        >
          {SPECIMEN_TABS.map((tab, index) => {
            const isSelected = index === activeIndex;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveIndex(index)}
                className={[
                  'relative rounded-sm px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer',
                  'focus-visible:outline-2 focus-visible:outline-accent',
                  isSelected ? 'text-accent-ink' : 'text-secondary hover:bg-subtle hover:text-ink',
                ].join(' ')}
              >
                {isSelected && (
                  <motion.span
                    layoutId="specimen-tab-pill"
                    transition={{ duration: instant ? 0 : 0.24, ease: STAMP_EASE }}
                    className="absolute inset-0 rounded-sm bg-accent"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{tab.tabLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative p-2.5 sm:p-3 lg:-mr-3">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 h-3 w-3 border-t border-l border-field"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 h-3 w-3 border-t border-r border-field"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 h-3 w-3 border-b border-l border-field"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 h-3 w-3 border-b border-r border-field"
        />

        <AnimatePresence mode="wait" initial={false}>
          <motion.article
            key={specimen.id}
            role="tabpanel"
            aria-label={`${specimen.tabLabel} specimen pass`}
            initial={instant ? false : { opacity: 0, x: 16, scale: 0.99 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={instant ? { opacity: 0 } : { opacity: 0, x: -16, scale: 0.99 }}
            transition={{ duration: instant ? 0 : 0.28, ease: STAMP_EASE }}
            className="ticket-surface relative rounded-md overflow-hidden"
          >
            <div className="h-[2px] w-full bg-rule/50 overflow-hidden" aria-hidden="true">
              <motion.div
                key={`${specimen.id}-${isPaused ? 'paused' : 'live'}`}
                initial={instant || isPaused ? { scaleX: 1 } : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={
                  instant || isPaused
                    ? { duration: 0 }
                    : { duration: AUTOPLAY_INTERVAL_MS / 1000, ease: 'linear' }
                }
                style={{ transformOrigin: '0% 50%' }}
                className="h-full w-full bg-accent"
              />
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone="accent">{specimen.category}</Badge>
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted tabular-nums">
                    {specimen.eventCode}
                  </span>
                </div>

                <Badge tone={specimen.availabilityTone} dot>
                  {specimen.availabilityLabel}
                </Badge>
              </div>

              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-ink">
                  {specimen.name}
                </h2>
                <p className="mt-1.5 inline-flex items-start gap-1.5 text-sm text-secondary">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{specimen.venue}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3 font-mono text-xs tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-ink">
                  <Calendar className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                  <span>{specimen.dateLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-secondary">
                  <Users className="h-3.5 w-3.5 text-muted shrink-0" aria-hidden="true" />
                  <span>{specimen.seatsLeft} seats remaining</span>
                </span>
              </div>
            </div>

            <div className="ticket-divider bg-subtle/45 px-5 sm:px-6 py-4 space-y-3.5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">
                    ADMISSION · INR
                  </p>
                  <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-ink">
                    {formatINR(specimen.priceInr)}
                  </p>
                </div>

                <Badge tone="neutral" size="sm">
                  {String(activeIndex + 1).padStart(2, '0')} / {String(SPECIMEN_TABS.length).padStart(2, '0')}
                </Badge>
              </div>

              <div className="border-t border-rule pt-3">
                <TicketBarcode serial={specimen.serial} />
              </div>
            </div>
          </motion.article>
        </AnimatePresence>
      </div>
    </div>
  );
}
