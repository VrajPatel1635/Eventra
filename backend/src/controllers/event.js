import { eventService as defaultEventService } from '../services/event.service.js';

export const createEventController = ({ eventService = defaultEventService } = {}) => {
  const createEvent = async (req, res) => {
    const event = await eventService.createEvent(req.body);
    res.status(201).json({ event });
  };

  const listEvents = async (req, res) => {
    const query = req.validated?.query ?? req.query;
    const result = await eventService.listEvents({
      includePast: query.includePast,
      role: req.user?.role,
      page: query.page,
      limit: query.limit,
    });
    res.status(200).json(result);
  };

  const searchEvents = async (req, res) => {
    const query = req.validated?.query ?? req.query;
    const result = await eventService.searchEvents(query);
    res.status(200).json(result);
  };

  const getEventById = async (req, res) => {
    const { id } = req.validated?.params ?? req.params;
    const event = await eventService.getEventById(id);
    res.status(200).json({ event });
  };

  const updateEvent = async (req, res) => {
    const { id } = req.validated?.params ?? req.params;
    const event = await eventService.updateEvent(id, req.body);
    res.status(200).json({ event });
  };

  const addSeats = async (req, res) => {
    const { id } = req.validated?.params ?? req.params;
    const { seats } = req.validated?.body ?? req.body;
    const event = await eventService.addSeats(id, seats);
    res.status(200).json({ event });
  };

  const cancelEvent = async (req, res) => {
    const { id } = req.validated?.params ?? req.params;
    const result = await eventService.cancelEvent(id);
    res.status(200).json(result);
  };

  const deleteEvent = async (req, res) => {
    const { id } = req.validated?.params ?? req.params;
    const event = await eventService.deleteEvent(id);
    res.status(200).json({ message: 'Event deleted successfully', event });
  };

  return {
    createEvent,
    listEvents,
    searchEvents,
    getEventById,
    updateEvent,
    addSeats,
    cancelEvent,
    deleteEvent,
  };
};

export const eventController = createEventController();
