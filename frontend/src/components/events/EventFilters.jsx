import { AlertCircle, ChevronDown, MapPin, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { EVENT_CATEGORY_OPTIONS } from '../../utils/constants.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';

export function EventFilters({
  filters,
  activeFilterCount,
  hasActiveFilters,
  filterError,
  onFilterChange,
  onClearFilters,
  totalResults,
  isLoading,
}) {
  const [showMobileRanges, setShowMobileRanges] = useState(false);

  const rangeFilterCount = ['startDate', 'endDate', 'minPrice', 'maxPrice'].filter(
    (key) => String(filters[key] ?? '').trim() !== ''
  ).length;

  const isRangeSectionVisible = showMobileRanges || rangeFilterCount > 0;

  return (
    <section
      aria-label="Filter upcoming events"
      className="ticket-surface rounded-md p-4 sm:p-5 space-y-4"
    >
      <div className="grid gap-3 md:grid-cols-12">
        <div className="md:col-span-5">
          <Input
            label="Event Name"
            name="name"
            type="search"
            placeholder="Search artist, fest, summit..."
            prefix={<Search className="h-4 w-4" aria-hidden="true" />}
            value={filters.name}
            onChange={(event) => onFilterChange('name', event.target.value)}
          />
        </div>

        <div className="md:col-span-4">
          <Input
            label="Venue / City"
            name="venue"
            type="search"
            placeholder="Hall, arena, Bengaluru..."
            prefix={<MapPin className="h-4 w-4" aria-hidden="true" />}
            value={filters.venue}
            onChange={(event) => onFilterChange('venue', event.target.value)}
          />
        </div>

        <div className="md:col-span-3 flex flex-col gap-1.5">
          <label
            htmlFor="event-category-filter"
            className="font-mono text-[11px] font-semibold uppercase tracking-wider text-secondary"
          >
            Category
          </label>
          <select
            id="event-category-filter"
            name="category"
            value={filters.category}
            onChange={(event) => onFilterChange('category', event.target.value)}
            className="h-10 w-full rounded-md border border-field bg-surface px-3 text-sm text-ink cursor-pointer focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          >
            <option value="">All Categories</option>
            {EVENT_CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between md:hidden">
        <button
          type="button"
          onClick={() => setShowMobileRanges((prev) => !prev)}
          aria-expanded={isRangeSectionVisible}
          className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-secondary hover:text-ink cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>Date & ₹ Price Range</span>
          {rangeFilterCount > 0 && <Badge tone="accent">{rangeFilterCount}</Badge>}
          <ChevronDown
            className={[
              'h-3.5 w-3.5 transition-transform duration-150',
              isRangeSectionVisible ? 'rotate-180' : '',
            ].join(' ')}
            aria-hidden="true"
          />
        </button>
      </div>

      <div
        className={[
          'grid gap-3 sm:grid-cols-2 lg:grid-cols-4',
          isRangeSectionVisible ? 'grid' : 'hidden md:grid',
        ].join(' ')}
      >
        <Input
          label="From Date"
          name="startDate"
          type="date"
          mono
          value={filters.startDate}
          onChange={(event) => onFilterChange('startDate', event.target.value)}
          inputClassName="cursor-pointer"
        />

        <Input
          label="To Date"
          name="endDate"
          type="date"
          mono
          value={filters.endDate}
          onChange={(event) => onFilterChange('endDate', event.target.value)}
          inputClassName="cursor-pointer"
        />

        <Input
          label="Min Price (INR)"
          name="minPrice"
          type="number"
          min="0"
          step="50"
          mono
          placeholder="0"
          prefix={<span className="font-mono text-xs font-bold text-secondary">₹</span>}
          value={filters.minPrice}
          onChange={(event) => onFilterChange('minPrice', event.target.value)}
        />

        <Input
          label="Max Price (INR)"
          name="maxPrice"
          type="number"
          min="0"
          step="50"
          mono
          placeholder="10000"
          prefix={<span className="font-mono text-xs font-bold text-secondary">₹</span>}
          value={filters.maxPrice}
          onChange={(event) => onFilterChange('maxPrice', event.target.value)}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3">
        {filterError ? (
          <p role="alert" className="inline-flex items-center gap-2 text-xs font-semibold text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{filterError}</span>
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] uppercase tracking-wider text-muted">
            <span>
              {isLoading
                ? 'SYNCING SCHEDULE...'
                : `${totalResults} ${totalResults === 1 ? 'EVENT' : 'EVENTS'} IN VIEW`}
            </span>
            {hasActiveFilters && (
              <Badge tone="accent">{activeFilterCount} FILTER{activeFilterCount > 1 ? 'S' : ''} ACTIVE</Badge>
            )}
          </div>
        )}

        <Button
          variant="ghost"
          size="sm"
          disabled={!hasActiveFilters}
          onClick={onClearFilters}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear Filters</span>
        </Button>
      </div>
    </section>
  );
}

