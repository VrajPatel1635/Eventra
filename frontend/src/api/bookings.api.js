import { apiClient, cleanQueryParams } from './client.js';

export const bookingsApi = {
  bookTickets: async (eventId, tickets) => {
    const response = await apiClient.post(`/events/${eventId}/book`, { tickets });
    return response.data;
  },

  getMyBookings: async ({ page, limit } = {}) => {
    const response = await apiClient.get('/bookings/me', {
      params: cleanQueryParams({ page, limit }),
    });
    return response.data;
  },

  cancelBooking: async (bookingId) => {
    const response = await apiClient.post(`/bookings/${bookingId}/cancel`);
    return response.data;
  },
};

