import { bookingService as defaultBookingService } from '../services/booking.service.js';

export const createBookingController = ({ bookingService = defaultBookingService } = {}) => {
  const bookTickets = async (req, res) => {
    const { id: eventId } = req.validated?.params ?? req.params;
    const { tickets } = req.validated?.body ?? req.body;

    const booking = await bookingService.bookTickets({
      userId: req.user.id,
      eventId,
      tickets,
    });

    res.status(201).json({ booking });
  };

  const getMyBookings = async (req, res) => {
    const query = req.validated?.query ?? req.query;
    const result = await bookingService.getMyBookings(req.user.id, {
      page: query?.page,
      limit: query?.limit,
    });
    res.status(200).json(result);
  };

  const cancelBooking = async (req, res) => {
    const { id: bookingId } = req.validated?.params ?? req.params;
    const booking = await bookingService.cancelBooking({
      userId: req.user.id,
      bookingId,
    });

    res.status(200).json({ booking });
  };

  const getEventBookings = async (req, res) => {
    const { id: eventId } = req.validated?.params ?? req.params;
    const result = await bookingService.getEventBookings(eventId);
    res.status(200).json(result);
  };

  const processEventRefunds = async (req, res) => {
    const { id: eventId } = req.validated?.params ?? req.params;
    const result = await bookingService.processEventRefunds(eventId);
    res.status(200).json(result);
  };

  return {
    bookTickets,
    getMyBookings,
    cancelBooking,
    getEventBookings,
    processEventRefunds,
  };
};

export const bookingController = createBookingController();
