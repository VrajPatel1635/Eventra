import mongoose from 'mongoose';
import { EVENT_CATEGORY_VALUES } from '../constants/eventCategories.js';
import { EVENT_STATUS, EVENT_STATUS_VALUES } from '../constants/eventStatus.js';

const eventSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      minlength: 1,
      maxlength: 32,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 160,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 200,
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
      index: true,
    },
    ticketPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    seatsAvailable: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'seatsAvailable must be a whole number',
      },
    },
    status: {
      type: String,
      required: true,
      enum: EVENT_STATUS_VALUES,
      default: EVENT_STATUS.SCHEDULED,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

eventSchema.index({ dateTime: 1, category: 1 });

export const Event = mongoose.models.Event ?? mongoose.model('Event', eventSchema);

