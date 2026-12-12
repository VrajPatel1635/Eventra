function EventSkeletonStub() {
  return (
    <div className="ticket-surface rounded-md overflow-hidden motion-safe:animate-pulse">
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="h-5 w-24 rounded-sm bg-subtle" />
          <div className="h-5 w-20 rounded-sm bg-subtle" />
        </div>
        <div className="space-y-2">
          <div className="h-6 w-3/4 rounded-sm bg-subtle" />
          <div className="h-4 w-1/2 rounded-sm bg-subtle" />
        </div>
        <div className="space-y-1.5 border-t border-rule pt-3">
          <div className="h-3.5 w-2/3 rounded-sm bg-subtle" />
          <div className="h-3.5 w-1/3 rounded-sm bg-subtle" />
        </div>
      </div>

      <div className="ticket-divider bg-subtle/45 px-5 py-4 flex items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="h-3 w-14 rounded-sm bg-subtle" />
          <div className="h-5 w-20 rounded-sm bg-subtle" />
        </div>
        <div className="h-10 w-28 rounded-md bg-subtle" />
      </div>
    </div>
  );
}

function BookingSkeletonStub() {
  return (
    <div className="ticket-surface rounded-md overflow-hidden motion-safe:animate-pulse">
      <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-2">
            <div className="h-5 w-20 rounded-sm bg-subtle" />
            <div className="h-4 w-24 rounded-sm bg-subtle" />
            <div className="h-5 w-20 rounded-sm bg-subtle" />
          </div>
          <div className="h-6 w-64 max-w-full rounded-sm bg-subtle" />
          <div className="h-4 w-48 max-w-full rounded-sm bg-subtle" />
        </div>

        <div className="rounded-md border border-rule bg-subtle/50 px-4 py-3 sm:min-w-48 space-y-2.5">
          <div className="h-4 w-24 rounded-sm bg-subtle" />
          <div className="h-6 w-28 rounded-sm bg-subtle" />
        </div>
      </div>

      <div className="ticket-divider bg-subtle/45 px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        <div className="h-4 w-28 rounded-sm bg-subtle" />
        <div className="h-8 w-32 rounded-md bg-subtle" />
      </div>
    </div>
  );
}

function RowSkeletonStub() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-rule bg-surface px-5 py-4 motion-safe:animate-pulse">
      <div className="space-y-2 min-w-48">
        <div className="flex items-center gap-2">
          <div className="h-5 w-20 rounded-sm bg-subtle" />
          <div className="h-4 w-16 rounded-sm bg-subtle" />
        </div>
        <div className="h-5 w-52 rounded-sm bg-subtle" />
      </div>

      <div className="flex items-center gap-4">
        <div className="h-5 w-20 rounded-sm bg-subtle" />
        <div className="h-5 w-16 rounded-sm bg-subtle" />
        <div className="h-8 w-24 rounded-md bg-subtle" />
      </div>
    </div>
  );
}

const VARIANT_MAP = {
  event: EventSkeletonStub,
  booking: BookingSkeletonStub,
  row: RowSkeletonStub,
};

export function SkeletonCard({ variant = 'event', count = 1, className = '' }) {
  const StubComponent = VARIANT_MAP[variant] ?? EventSkeletonStub;

  return (
    <div
      aria-busy="true"
      aria-label="Loading content"
      className={className || (count > 1 ? 'contents' : '')}
    >
      {Array.from({ length: count }).map((_, index) => (
        <StubComponent key={index} />
      ))}
    </div>
  );
}
