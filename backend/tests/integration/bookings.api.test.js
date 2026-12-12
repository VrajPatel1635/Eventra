import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import {
  BOOKING_STATUS,
  CANCELLATION_ACTORS,
  REFUND_STATUS,
} from '../../src/constants/bookingStatus.js';
import { EVENT_STATUS } from '../../src/constants/eventStatus.js';
import { ROLES } from '../../src/constants/roles.js';
import { Booking } from '../../src/models/booking.js';
import { Event } from '../../src/models/event.js';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/db.setup.js';
import { seedAuthenticatedUser, seedTestEvent } from '../setup/testHelpers.js';

describe('Bookings API integration — POST /api/events/:id/book', () => {
  let app;

  beforeAll(async () => {
    await connectTestDatabase();
    app = createApp();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('books tickets atomically, stores INR price snapshot, and decrements seatsAvailable in Atlas', async () => {
    const { user, accessToken } = await seedAuthenticatedUser({
      email: 'buyer@eventra.local',
      role: ROLES.USER,
    });
    const event = await seedTestEvent({
      eventCode: 'EVT-BOOK-1',
      ticketPrice: 1250,
      seatsAvailable: 10,
      dateTime: new Date(Date.now() + 86_400_000),
    });

    const res = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toEqual({
      id: expect.any(String),
      user: String(user._id),
      event: String(event._id),
      eventSnapshot: {
        eventCode: 'EVT-BOOK-1',
        name: event.name,
        venue: event.venue,
        category: event.category,
        dateTime: event.dateTime.toISOString(),
        ticketPrice: 1250,
      },
      tickets: 2,
      totalPrice: 2500,
      currency: 'INR',
      bookedAt: expect.any(String),
      status: BOOKING_STATUS.CONFIRMED,
      cancelledBy: null,
      cancellationReason: null,
      cancelledAt: null,
      refundStatus: REFUND_STATUS.NOT_APPLICABLE,
      refundedAt: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });

    const updatedEvent = await Event.findById(event._id);
    expect(updatedEvent.seatsAvailable).toBe(8);
  });

  it('preserves existing booking totalPrice and snapshot when event ticketPrice changes later', async () => {
    const { accessToken: userToken } = await seedAuthenticatedUser({
      email: 'buyer@eventra.local',
      role: ROLES.USER,
    });
    const { accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });
    const event = await seedTestEvent({
      eventCode: 'EVT-SNAP',
      ticketPrice: 1000,
      seatsAvailable: 20,
      dateTime: new Date(Date.now() + 86_400_000),
    });

    const bookRes = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.totalPrice).toBe(3000);

    const updateRes = await request(app)
      .put(`/api/events/${event._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 2500 });
    expect(updateRes.status).toBe(200);

    const savedBooking = await Booking.findById(bookRes.body.booking.id);
    expect(savedBooking.totalPrice).toBe(3000);
    expect(savedBooking.eventSnapshot.ticketPrice).toBe(1000);
    expect(savedBooking.currency).toBe('INR');
  });

  it('rejects unauthenticated requests (401), invalid ObjectId (400), and missing events (404)', async () => {
    const { accessToken } = await seedAuthenticatedUser({ email: 'user@eventra.local' });
    const event = await seedTestEvent({ eventCode: 'EVT-AUTH' });

    expect((await request(app).post(`/api/events/${event._id}/book`).send({ tickets: 1 })).status).toBe(
      401
    );

    const badIdRes = await request(app)
      .post('/api/events/not-an-id/book')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tickets: 1 });
    expect(badIdRes.status).toBe(400);

    const missingRes = await request(app)
      .post('/api/events/507f1f77bcf86cd799439099/book')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tickets: 1 });
    expect(missingRes.status).toBe(404);
  });

  it('rejects non-whole or invalid ticket counts (0, -1, 1.5, "2", missing) with 400 without changing seats', async () => {
    const { accessToken } = await seedAuthenticatedUser({ email: 'user@eventra.local' });
    const event = await seedTestEvent({
      eventCode: 'EVT-INVALID-QTY',
      seatsAvailable: 15,
      dateTime: new Date(Date.now() + 86_400_000),
    });

    for (const payload of [{ tickets: 0 }, { tickets: -1 }, { tickets: 1.5 }, { tickets: '2' }, {}]) {
      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Validation failed');
    }

    expect((await Event.findById(event._id)).seatsAvailable).toBe(15);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it('rejects booking a past event (400) and insufficient seats (409) without modifying seatsAvailable', async () => {
    const { accessToken } = await seedAuthenticatedUser({ email: 'user@eventra.local' });
    const pastEvent = await seedTestEvent({
      eventCode: 'EVT-PAST-BOOK',
      seatsAvailable: 10,
      dateTime: new Date(Date.now() - 60_000),
    });
    const lowSeatEvent = await seedTestEvent({
      eventCode: 'EVT-LOW-SEATS',
      seatsAvailable: 2,
      dateTime: new Date(Date.now() + 86_400_000),
    });

    const pastRes = await request(app)
      .post(`/api/events/${pastEvent._id}/book`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tickets: 1 });
    expect(pastRes.status).toBe(400);
    expect((await Event.findById(pastEvent._id)).seatsAvailable).toBe(10);

    const overbookRes = await request(app)
      .post(`/api/events/${lowSeatEvent._id}/book`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tickets: 3 });
    expect(overbookRes.status).toBe(409);
    expect((await Event.findById(lowSeatEvent._id)).seatsAvailable).toBe(2);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it('prevents overselling under concurrent requests for remaining seats (one 201, one 409, seats never negative)', async () => {
    const { accessToken: tokenA } = await seedAuthenticatedUser({ email: 'usera@eventra.local' });
    const { accessToken: tokenB } = await seedAuthenticatedUser({ email: 'userb@eventra.local' });
    const event = await seedTestEvent({
      eventCode: 'EVT-RACE',
      seatsAvailable: 3,
      dateTime: new Date(Date.now() + 86_400_000),
    });

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tickets: 2 }),
      request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ tickets: 2 }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const refreshedEvent = await Event.findById(event._id);
    expect(refreshedEvent.seatsAvailable).toBe(1);
    expect(refreshedEvent.seatsAvailable).toBeGreaterThanOrEqual(0);
    expect(await Booking.countDocuments({ event: event._id })).toBe(1);
  });
});

describe('Bookings API integration — GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
  let app;

  beforeAll(async () => {
    await connectTestDatabase();
    app = createApp();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('GET /api/bookings/me requires auth (401), isolates per user, sorts newest-first, and preserves snapshot fallback if event deleted', async () => {
    expect((await request(app).get('/api/bookings/me')).status).toBe(401);

    const { accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });
    const { accessToken: aliceToken } = await seedAuthenticatedUser({
      email: 'alice@eventra.local',
      role: ROLES.USER,
    });
    const { accessToken: bobToken } = await seedAuthenticatedUser({
      email: 'bob@eventra.local',
      role: ROLES.USER,
    });

    const eventOne = await seedTestEvent({
      eventCode: 'EVT-ME-1',
      name: 'First Show',
      ticketPrice: 800,
      seatsAvailable: 20,
      dateTime: new Date(Date.now() + 86_400_000),
    });
    const eventTwo = await seedTestEvent({
      eventCode: 'EVT-ME-2',
      name: 'Second Show',
      ticketPrice: 1500,
      seatsAvailable: 20,
      dateTime: new Date(Date.now() + 172_800_000),
    });

    const firstBook = await request(app)
      .post(`/api/events/${eventOne._id}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 2 });
    const secondBook = await request(app)
      .post(`/api/events/${eventTwo._id}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 1 });
    await request(app)
      .post(`/api/events/${eventTwo._id}/book`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tickets: 3 });

    // Cancel Alice's first booking and delete eventOne so snapshot fallback is tested
    await request(app)
      .post(`/api/bookings/${firstBook.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${aliceToken}`);
    const delRes = await request(app)
      .delete(`/api/events/${eventOne._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);

    const aliceMe = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(aliceMe.status).toBe(200);
    expect(aliceMe.body).not.toHaveProperty('pagination');
    expect(aliceMe.body.bookings).toHaveLength(2);
    expect(aliceMe.body.bookings.map((b) => b.id)).toEqual([
      secondBook.body.booking.id,
      firstBook.body.booking.id,
    ]);

    // Live populated eventDetails on booking 0
    expect(aliceMe.body.bookings[0].eventDetails).toMatchObject({
      id: String(eventTwo._id),
      eventCode: 'EVT-ME-2',
      status: EVENT_STATUS.SCHEDULED,
    });
    expect(aliceMe.body.bookings[0].currency).toBe('INR');
    expect(aliceMe.body.bookings[0].refundStatus).toBe(REFUND_STATUS.NOT_APPLICABLE);
    expect(aliceMe.body.bookings[0].refundedAt).toBeNull();

    // Deleted event preserves booking record, INR totalPrice, cancellation info, and snapshot fallback
    expect(aliceMe.body.bookings[1].eventSnapshot).toMatchObject({
      eventCode: 'EVT-ME-1',
      name: 'First Show',
      ticketPrice: 800,
    });
    expect(aliceMe.body.bookings[1].eventDetails).toMatchObject({
      eventCode: 'EVT-ME-1',
      name: 'First Show',
      ticketPrice: 800,
    });
    expect(aliceMe.body.bookings[1].totalPrice).toBe(1600);
    expect(aliceMe.body.bookings[1].currency).toBe('INR');
    expect(aliceMe.body.bookings[1].status).toBe(BOOKING_STATUS.CANCELLED);
    expect(aliceMe.body.bookings[1].cancelledBy).toBe(CANCELLATION_ACTORS.USER);
    expect(aliceMe.body.bookings[1].cancelledAt).toEqual(expect.any(String));
    expect(aliceMe.body.bookings[1].refundStatus).toBe(REFUND_STATUS.PENDING);
    expect(aliceMe.body.bookings[1].refundedAt).toBeNull();
  });

  it('GET /api/bookings/me supports optional pagination (?page=&limit=, max 100) and rejects invalid params', async () => {
    const { accessToken: userToken } = await seedAuthenticatedUser({ email: 'paged@eventra.local' });
    const event = await seedTestEvent({
      eventCode: 'EVT-PG-BOOK',
      seatsAvailable: 30,
      dateTime: new Date(Date.now() + 86_400_000),
    });

    const createdIds = [];
    for (let i = 0; i < 3; i += 1) {
      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      createdIds.push(bookRes.body.booking.id);
    }

    const page2Res = await request(app)
      .get('/api/bookings/me?page=2&limit=2')
      .set('Authorization', `Bearer ${userToken}`);

    expect(page2Res.status).toBe(200);
    expect(page2Res.body.bookings.map((b) => b.id)).toEqual([createdIds[0]]);
    expect(page2Res.body.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    const limitOnlyRes = await request(app)
      .get('/api/bookings/me?limit=2')
      .set('Authorization', `Bearer ${userToken}`);
    expect(limitOnlyRes.status).toBe(200);
    expect(limitOnlyRes.body.bookings).toHaveLength(2);
    expect(limitOnlyRes.body.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    for (const badQuery of ['?page=0', '?page=-1', '?page=1.5', '?limit=0', '?limit=101', '?limit=abc']) {
      const badRes = await request(app)
        .get(`/api/bookings/me${badQuery}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(badRes.status).toBe(400);
    }
  });

  it('POST /api/bookings/:id/cancel enforces owner (403), before-start (400), missing/invalid (404/400), and concurrent double-cancel (409)', async () => {
    const { user: owner, accessToken: ownerToken } = await seedAuthenticatedUser({
      email: 'owner@eventra.local',
      role: ROLES.USER,
    });
    const { accessToken: otherToken } = await seedAuthenticatedUser({
      email: 'intruder@eventra.local',
      role: ROLES.USER,
    });

    const upcomingEvent = await seedTestEvent({
      eventCode: 'EVT-CANCEL-OK',
      seatsAvailable: 10,
      dateTime: new Date(Date.now() + 86_400_000),
    });
    const pastEvent = await seedTestEvent({
      eventCode: 'EVT-STARTED',
      seatsAvailable: 10,
      dateTime: new Date(Date.now() - 60_000),
    });

    const bookRes = await request(app)
      .post(`/api/events/${upcomingEvent._id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 4 });
    expect((await Event.findById(upcomingEvent._id)).seatsAvailable).toBe(6);

    const bookingId = bookRes.body.booking.id;

    // Unauthenticated, invalid ObjectId, missing, and non-owner checks
    expect((await request(app).post(`/api/bookings/${bookingId}/cancel`)).status).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/bookings/bad-id/cancel')
          .set('Authorization', `Bearer ${ownerToken}`)
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/bookings/507f1f77bcf86cd799439099/cancel')
          .set('Authorization', `Bearer ${ownerToken}`)
      ).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${otherToken}`)
      ).status
    ).toBe(403);

    // Concurrent double-cancel race: only ONE succeeds (200) and seats restore ONCE (6 -> 10)
    const [cancelA, cancelB] = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`),
    ]);

    expect([cancelA.status, cancelB.status].sort((a, b) => a - b)).toEqual([200, 409]);
    expect((await Event.findById(upcomingEvent._id)).seatsAvailable).toBe(10);

    const updatedBooking = await Booking.findById(bookingId);
    expect(updatedBooking.status).toBe(BOOKING_STATUS.CANCELLED);
    expect(updatedBooking.cancelledBy).toBe(CANCELLATION_ACTORS.USER);
    expect(updatedBooking.refundStatus).toBe(REFUND_STATUS.PENDING);
    expect(updatedBooking.refundedAt).toBeNull();

    // Cancelling a free booking (totalPrice === 0) keeps refundStatus as not_applicable
    const freeEvent = await seedTestEvent({
      eventCode: 'EVT-FREE-CANCEL',
      ticketPrice: 0,
      seatsAvailable: 10,
      dateTime: new Date(Date.now() + 86_400_000),
    });
    const freeBookRes = await request(app)
      .post(`/api/events/${freeEvent._id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 2 });
    expect(freeBookRes.body.booking.totalPrice).toBe(0);

    const freeCancelRes = await request(app)
      .post(`/api/bookings/${freeBookRes.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(freeCancelRes.status).toBe(200);
    expect(freeCancelRes.body.booking.refundStatus).toBe(REFUND_STATUS.NOT_APPLICABLE);
    expect(freeCancelRes.body.booking.refundedAt).toBeNull();

    // Sequential retry also returns 409 without double-restoring seats
    const retryRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(retryRes.status).toBe(409);
    expect((await Event.findById(upcomingEvent._id)).seatsAvailable).toBe(10);

    // Rejects cancellation after event has started
    const pastBooking = await Booking.create({
      user: owner._id,
      event: pastEvent._id,
      eventSnapshot: {
        eventCode: pastEvent.eventCode,
        name: pastEvent.name,
        venue: pastEvent.venue,
        category: pastEvent.category,
        dateTime: pastEvent.dateTime,
        ticketPrice: pastEvent.ticketPrice,
      },
      tickets: 2,
      totalPrice: pastEvent.ticketPrice * 2,
      currency: 'INR',
      status: BOOKING_STATUS.CONFIRMED,
    });

    const pastCancelRes = await request(app)
      .post(`/api/bookings/${pastBooking._id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(pastCancelRes.status).toBe(400);
    expect((await Booking.findById(pastBooking._id)).status).toBe(BOOKING_STATUS.CONFIRMED);
    expect((await Event.findById(pastEvent._id)).seatsAvailable).toBe(10);
  });
});

