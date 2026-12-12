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
    const bookings = await bookingService.getMyBookings(req.user.id);
    res.status(200).json({ bookings });
  };

  const cancelBooking = async (req, res) => {
    const { id: bookingId } = req.validated?.params ?? req.params;
    const booking = await bookingService.cancelBooking({
      userId: req.user.id,
      bookingId,
    });

    res.status(200).json({ booking });
  };

  return {
    bookTickets,
    getMyBookings,
    cancelBooking,
  };
};

export const bookingController = createBookingController();
