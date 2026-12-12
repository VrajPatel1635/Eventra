export function BrandLogo({ className = '' }) {
  return (
    <span
      className={[
        'inline-flex items-center rounded-md border border-rule bg-[#F4F3EE] px-2 py-1 shadow-xs',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <img
        src="/Eventra_Logo.png"
        alt="Eventra — Curated Live Experiences"
        className="h-8 sm:h-9 w-auto object-contain block"
      />
    </span>
  );
}

