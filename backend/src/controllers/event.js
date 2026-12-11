import { eventService as defaultEventService } from '../services/event.service.js';

export const createEventController = ({ eventService = defaultEventService } = {}) => {
  const createEvent = async (req, res) => {
    const event = await eventService.createEvent(req.body);
    res.status(201).json({ event });
  };

  return {
    createEvent,
  };
};

export const eventController = createEventController();

