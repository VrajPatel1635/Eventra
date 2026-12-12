import mongoose from 'mongoose';
import {
  BOOKING_STATUS,
  BOOKING_STATUS_VALUES,
  CANCELLATION_ACTOR_VALUES,
  REFUND_STATUS,
  REFUND_STATUS_VALUES,
} from '../constants/bookingStatus.js';
import { EVENT_CATEGORY_VALUES } from '../constants/eventCategories.js';

const eventSnapshotSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: EVENT_CATEGORY_VALUES,
      lowercase: true,
      trim: true,
    },
    dateTime: {
      type: Date,
      required: true,
    },
    ticketPrice: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    eventSnapshot: {
      type: eventSnapshotSchema,
      required: true,
    },
    tickets: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'tickets must be a whole number',
      },
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      required: true,
      enum: ['INR'],
      default: 'INR',
      uppercase: true,
      trim: true,
    },
    bookedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      required: true,
      enum: BOOKING_STATUS_VALUES,
      default: BOOKING_STATUS.CONFIRMED,
    },
    cancelledBy: {
      type: String,
      enum: [...CANCELLATION_ACTOR_VALUES, null],
      default: null,
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    refundStatus: {
      type: String,
      required: true,
      enum: REFUND_STATUS_VALUES,
      default: REFUND_STATUS.NOT_APPLICABLE,
    },
    refundedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

bookingSchema.index({ user: 1, bookedAt: -1 });
bookingSchema.index({ event: 1, status: 1, refundStatus: 1 });

export const Booking = mongoose.models.Booking ?? mongoose.model('Booking', bookingSchema);

