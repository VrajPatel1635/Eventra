import { apiClient, cleanQueryParams } from './client.js';

export const eventsApi = {
  listEvents: async ({ includePast, page, limit } = {}, config = {}) => {
    const response = await apiClient.get('/events', {
      params: cleanQueryParams({ includePast, page, limit }),
      signal: config.signal,
    });
    return response.data;
  },

  searchEvents: async (filters = {}, config = {}) => {
    const response = await apiClient.get('/events/search', {
      params: cleanQueryParams(filters),
      signal: config.signal,
    });
    return response.data;
  },

  getEventById: async (eventId) => {
    const response = await apiClient.get(`/events/${eventId}`);
    return response.data;
  },

  createEvent: async (payload) => {
    const response = await apiClient.post('/events', payload);
    return response.data;
  },

  updateEvent: async (eventId, payload) => {
    const response = await apiClient.put(`/events/${eventId}`, payload);
    return response.data;
  },

  addSeats: async (eventId, seats) => {
    const response = await apiClient.post(`/events/${eventId}/add-seats`, { seats });
    return response.data;
  },

  cancelEvent: async (eventId) => {
    const response = await apiClient.post(`/events/${eventId}/cancel`);
    return response.data;
  },

  deleteEvent: async (eventId) => {
    const response = await apiClient.delete(`/events/${eventId}`);
    return response.data;
  },

  getEventBookings: async (eventId) => {
    const response = await apiClient.get(`/events/${eventId}/bookings`);
    return response.data;
  },

  processEventRefunds: async (eventId) => {
    const response = await apiClient.post(`/events/${eventId}/process-refunds`);
    return response.data;
  },
};

