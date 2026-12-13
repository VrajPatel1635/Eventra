export function BrandLogo({ className = '' }) {
  return (
    <span
      className={['inline-flex items-center gap-2.5 text-ink select-none', className]
        .filter(Boolean)
        .join(' ')}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 36 28"
        fill="none"
        aria-hidden="true"
        focusable="false"
        className="h-7 w-9 shrink-0"
      >
        <path
          d="M4 2H32A3 3 0 0 1 35 5V11A3 3 0 0 0 35 17V23A3 3 0 0 1 32 26H4A3 3 0 0 1 1 23V17A3 3 0 0 0 1 11V5A3 3 0 0 1 4 2Z"
          fill="var(--bg-subtle)"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinejoin="round"
        />
        <line
          x1="24"
          y1="5.5"
          x2="24"
          y2="22.5"
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="2 2.6"
        />
        <rect x="6.5" y="8" width="12.5" height="2.2" rx="1.1" fill="currentColor" />
        <rect x="6.5" y="12.9" width="9.5" height="2.2" rx="1.1" fill="var(--accent)" />
        <rect x="6.5" y="17.8" width="12.5" height="2.2" rx="1.1" fill="currentColor" />
        <circle cx="29" cy="14" r="1.9" fill="var(--accent)" />
      </svg>

      <span className="font-display text-lg sm:text-xl font-bold tracking-tight leading-none text-ink">
        Eventra
      </span>
    </span>
  );
}
