import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { bookingsApi } from '../api/bookings.api.js';
import { getApiErrorMessage, isRequestCanceled } from '../api/client.js';
import { BOOKING_STATUS, REFUND_STATUS } from '../utils/constants.js';

const roundINR = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100;

export function useBookings({ initialPage = 1, limit } = {}) {
  const [page, setPage] = useState(initialPage);
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const abortControllerRef = useRef(null);
  const requestVersionRef = useRef(0);

  const cancelPendingRequest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const fetchBookings = useCallback(
    async ({ currentPage = page } = {}) => {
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
        const data = await bookingsApi.getMyBookings(paginationParams, {
          signal: controller.signal,
        });

        if (requestVersionRef.current !== version) return;

        setBookings(data.bookings ?? []);
        setPagination(data.pagination ?? null);
      } catch (error) {
        if (isRequestCanceled(error) || requestVersionRef.current !== version) {
          return;
        }
        setFetchError(getApiErrorMessage(error, 'Failed to load your bookings.'));
      } finally {
        if (requestVersionRef.current === version) {
          setIsLoading(false);
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
        }
      }
    },
    [limit, page]
  );

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      fetchBookings({ currentPage: page });
    }, 0);

    return () => {
      window.clearTimeout(timerId);
      cancelPendingRequest();
    };
  }, [page, fetchBookings, cancelPendingRequest]);

  const refetch = useCallback(() => fetchBookings({ currentPage: page }), [fetchBookings, page]);

  const cancelBooking = useCallback(
    async (bookingId) => {
      try {
        const data = await bookingsApi.cancelBooking(bookingId);
        const updated = data.booking;

        if (updated?.id) {
          setBookings((prev) =>
            prev.map((item) =>
              item.id === updated.id
                ? {
                    ...item,
                    ...updated,
                    eventDetails: item.eventDetails,
                  }
                : item
            )
          );
        }

        await fetchBookings({ currentPage: page });
        return updated;
      } catch (error) {
        const status = error?.response?.status;
        if (status === 409 || status === 400) {
          fetchBookings({ currentPage: page });
        }
        throw error;
      }
    },
    [fetchBookings, page]
  );

  const summary = useMemo(() => {
    let confirmedCount = 0;
    let cancelledCount = 0;
    let pendingRefundCount = 0;
    let pendingRefundAmountInr = 0;

    for (const booking of bookings) {
      if (booking.status === BOOKING_STATUS.CONFIRMED) {
        confirmedCount += 1;
      } else if (booking.status === BOOKING_STATUS.CANCELLED) {
        cancelledCount += 1;

        if (booking.refundStatus === REFUND_STATUS.PENDING) {
          pendingRefundCount += 1;
          pendingRefundAmountInr = roundINR(
            pendingRefundAmountInr + Number(booking.totalPrice ?? 0)
          );
        }
      }
    }

    return {
      totalCount: bookings.length,
      confirmedCount,
      cancelledCount,
      pendingRefundCount,
      pendingRefundAmountInr,
    };
  }, [bookings]);

  return {
    bookings,
    pagination,
    page,
    setPage,
    summary,
    isLoading,
    fetchError,
    refetch,
    cancelBooking,
  };
}
