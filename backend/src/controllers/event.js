import { eventService as defaultEventService } from '../services/event.service.js';

export const createEventController = ({ eventService = defaultEventService } = {}) => {
  const createEvent = async (req, res) => {
    const event = await eventService.createEvent(req.body);
    res.status(201).json({ event });
  };

  const listEvents = async (req, res) => {
    const query = req.validated?.query ?? req.query;
    const events = await eventService.listEvents({
      includePast: query.includePast,
      role: req.user?.role,
    });
    res.status(200).json({ events });
  };

  const searchEvents = async (req, res) => {
    const query = req.validated?.query ?? req.query;
    const events = await eventService.searchEvents(query);
    res.status(200).json({ events });
  };

  const getEventById = async (req, res) => {
    const { id } = req.validated?.params ?? req.params;
    const event = await eventService.getEventById(id);
    res.status(200).json({ event });
  };

  return {
    createEvent,
    listEvents,
    searchEvents,
    getEventById,
  };
};

export const eventController = createEventController();
