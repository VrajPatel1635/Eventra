import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getApiErrorMessage, isRequestCanceled } from '../api/client.js';
import { eventsApi } from '../api/events.api.js';
import { getEventFilterError } from '../utils/validators.js';

export const INITIAL_EVENT_FILTERS = Object.freeze({
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
});

const FILTER_KEYS = Object.keys(INITIAL_EVENT_FILTERS);
const SEARCH_DEBOUNCE_MS = 300;

export function useEvents({ initialPage = 1, limit } = {}) {
  const [filters, setFilters] = useState(INITIAL_EVENT_FILTERS);
  const [page, setPage] = useState(initialPage);
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const abortControllerRef = useRef(null);
  const timerRef = useRef(null);
  const hasFetchedOnceRef = useRef(false);
  const requestVersionRef = useRef(0);

  const filterError = useMemo(() => getEventFilterError(filters), [filters]);

  const activeFilterCount = useMemo(
    () =>
      FILTER_KEYS.reduce(
        (count, key) => (String(filters[key] ?? '').trim() !== '' ? count + 1 : count),
        0
      ),
    [filters]
  );

  const hasActiveFilters = activeFilterCount > 0;

  const cancelPendingOperations = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const executeFetch = useCallback(async ({ currentFilters, currentPage, activeSearch }) => {
    const version = requestVersionRef.current + 1;
    requestVersionRef.current = version;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setFetchError('');

    const paginationParams = limit ? { page: currentPage, limit } : {};

    try {
      const data = activeSearch
        ? await eventsApi.searchEvents(
            { ...currentFilters, ...paginationParams },
            { signal: controller.signal }
          )
        : await eventsApi.listEvents(paginationParams, { signal: controller.signal });

      if (requestVersionRef.current !== version) return;

      hasFetchedOnceRef.current = true;
      setEvents(data.events ?? []);
      setPagination(data.pagination ?? null);
    } catch (error) {
      if (isRequestCanceled(error) || requestVersionRef.current !== version) {
        return;
      }
      setFetchError(getApiErrorMessage(error, 'Failed to load events schedule.'));
    } finally {
      if (requestVersionRef.current === version) {
        setIsLoading(false);
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    }
  }, [limit]);

  useEffect(() => {
    cancelPendingOperations();

    if (filterError) {
      return undefined;
    }

    const delay = hasFetchedOnceRef.current ? SEARCH_DEBOUNCE_MS : 0;

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      executeFetch({
        currentFilters: filters,
        currentPage: page,
        activeSearch: hasActiveFilters,
      });
    }, delay);

    return () => {
      cancelPendingOperations();
    };
  }, [filters, page, filterError, hasActiveFilters, cancelPendingOperations, executeFetch]);

  const updateFilter = useCallback((field, value) => {
    setPage(1);
    setFilters((prev) => ({
      ...prev,
      [field]: value,
    }));
  }, []);

  const clearFilters = useCallback(() => {
    setPage(1);
    setFilters(INITIAL_EVENT_FILTERS);
  }, []);

  const refetch = useCallback(() => {
    if (filterError) return Promise.resolve();
    cancelPendingOperations();
    return executeFetch({
      currentFilters: filters,
      currentPage: page,
      activeSearch: hasActiveFilters,
    });
  }, [filterError, cancelPendingOperations, executeFetch, filters, page, hasActiveFilters]);

  const patchEventInList = useCallback((updatedEvent) => {
    if (!updatedEvent?.id) return;
    setEvents((prev) =>
      prev.map((item) => (item.id === updatedEvent.id ? updatedEvent : item))
    );
  }, []);

  return {
    events,
    pagination,
    page,
    setPage,
    filters,
    activeFilterCount,
    hasActiveFilters,
    filterError,
    isLoading: !filterError && isLoading,
    fetchError: filterError ? '' : fetchError,
    updateFilter,
    clearFilters,
    refetch,
    patchEventInList,
  };
}

