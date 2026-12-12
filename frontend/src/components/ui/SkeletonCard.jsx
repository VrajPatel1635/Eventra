function EventSkeletonStub() {
  return (
    <div className="ticket-surface rounded-md overflow-hidden animate-pulse">
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="h-5 w-24 rounded-sm bg-subtle" />
          <div className="h-5 w-20 rounded-sm bg-subtle" />
        </div>
        <div className="space-y-2">
          <div className="h-6 w-3/4 rounded-sm bg-subtle" />
          <div className="h-4 w-1/2 rounded-sm bg-subtle" />
        </div>
        <div className="h-4 w-2/3 rounded-sm bg-subtle" />
      </div>

      <div className="ticket-divider px-5 py-4 flex items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="h-3 w-14 rounded-sm bg-subtle" />
          <div className="h-5 w-20 rounded-sm bg-subtle" />
        </div>
        <div className="h-9 w-24 rounded-md bg-subtle" />
      </div>
    </div>
  );
}

function BookingSkeletonStub() {
  return (
    <div className="ticket-surface rounded-md overflow-hidden animate-pulse">
      <div className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-4 w-28 rounded-sm bg-subtle" />
          <div className="h-6 w-56 rounded-sm bg-subtle" />
        </div>
        <div className="h-6 w-24 rounded-sm bg-subtle" />
      </div>

      <div className="ticket-divider px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-6">
          <div className="h-8 w-20 rounded-sm bg-subtle" />
          <div className="h-8 w-24 rounded-sm bg-subtle" />
        </div>
        <div className="h-8 w-28 rounded-md bg-subtle" />
      </div>
    </div>
  );
}

function RowSkeletonStub() {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-rule bg-surface px-4 py-3.5 animate-pulse">
      <div className="flex items-center gap-3 w-2/3">
        <div className="h-5 w-20 rounded-sm bg-subtle shrink-0" />
        <div className="h-5 w-48 rounded-sm bg-subtle" />
      </div>
      <div className="h-8 w-24 rounded-md bg-subtle" />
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

