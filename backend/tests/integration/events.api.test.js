import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { BOOKING_STATUS, CANCELLATION_ACTORS } from '../../src/constants/bookingStatus.js';
import { EVENT_STATUS } from '../../src/constants/eventStatus.js';
import { ROLES } from '../../src/constants/roles.js';
import { Booking } from '../../src/models/booking.js';
import { Event } from '../../src/models/event.js';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/db.setup.js';
import {
  buildEventPayload,
  seedAuthenticatedUser,
  seedTestEvent,
} from '../setup/testHelpers.js';

describe('Events API integration — POST /api/events', () => {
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

  it('allows an admin to create an event (201) and persists normalized uppercase eventCode in Atlas', async () => {
    const { accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });
    const payload = buildEventPayload({
      eventCode: '  evt-2027  ',
      category: 'Conference',
    });

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.event).toEqual({
      id: expect.any(String),
      eventCode: 'EVT-2027',
      name: payload.name,
      venue: payload.venue,
      category: 'conference',
      dateTime: '2027-06-15T19:30:00.000Z',
      ticketPrice: payload.ticketPrice,
      seatsAvailable: payload.seatsAvailable,
      status: EVENT_STATUS.SCHEDULED,
      cancelledAt: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });

    const saved = await Event.findById(res.body.event.id);
    expect(saved).not.toBeNull();
    expect(saved.eventCode).toBe('EVT-2027');
    expect(saved.category).toBe('conference');
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).post('/api/events').send(buildEventPayload());

    expect(res.status).toBe(401);
    expect(await Event.countDocuments()).toBe(0);
  });

  it('rejects non-admin users with 403 Forbidden', async () => {
    const { accessToken: userToken } = await seedAuthenticatedUser({
      email: 'user@eventra.local',
      role: ROLES.USER,
    });

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(buildEventPayload());

    expect(res.status).toBe(403);
    expect(await Event.countDocuments()).toBe(0);
  });

  it('rejects duplicate eventCode case-insensitively and trimmed with 409 Conflict', async () => {
    const { accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });

    const firstRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(buildEventPayload({ eventCode: 'EVT-01' }));
    expect(firstRes.status).toBe(201);

    const dupRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(buildEventPayload({ eventCode: '  evt-01  ', name: 'Different Name' }));

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.message).toMatch(/EVT-01/i);
    expect(await Event.countDocuments()).toBe(1);
  });

  it('rejects negative price, negative/non-integer seats, invalid category/date, and missing fields with 400', async () => {
    const { accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });

    const badPayloads = [
      buildEventPayload({ ticketPrice: -10 }),
      buildEventPayload({ seatsAvailable: -1 }),
      buildEventPayload({ seatsAvailable: 12.5 }),
      buildEventPayload({ category: 'arcade' }),
      buildEventPayload({ dateTime: 'not-a-valid-date' }),
      buildEventPayload({ eventCode: '   ' }),
      { name: 'Missing Everything Else' },
    ];

    for (const payload of badPayloads) {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Validation failed');
      expect(Array.isArray(res.body.errors)).toBe(true);
      expect(res.body.errors.length).toBeGreaterThan(0);
    }

    expect(await Event.countDocuments()).toBe(0);
  });
});

describe('Events API integration — GET /api/events & GET /api/events/:id', () => {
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

  it('GET /api/events requires authentication (401)', async () => {
    const res = await request(app).get('/api/events');

    expect(res.status).toBe(401);
  });

  it('GET /api/events returns only upcoming events sorted ascending by dateTime', async () => {
    const { accessToken: userToken } = await seedAuthenticatedUser({
      email: 'user@eventra.local',
      role: ROLES.USER,
    });

    await seedTestEvent({
      eventCode: 'EVT-PAST',
      name: 'Past Event',
      dateTime: new Date(Date.now() - 86_400_000),
    });
    await seedTestEvent({
      eventCode: 'EVT-LATER',
      name: 'Later Event',
      dateTime: new Date(Date.now() + 172_800_000),
    });
    await seedTestEvent({
      eventCode: 'EVT-SOONER',
      name: 'Sooner Event',
      dateTime: new Date(Date.now() + 86_400_000),
    });

    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e) => e.eventCode)).toEqual(['EVT-SOONER', 'EVT-LATER']);
  });

  it('returns all events for admin with ?includePast=true but keeps regular users on upcoming only', async () => {
    const { accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });
    const { accessToken: userToken } = await seedAuthenticatedUser({
      email: 'user@eventra.local',
      role: ROLES.USER,
    });

    await seedTestEvent({
      eventCode: 'EVT-PAST',
      dateTime: new Date(Date.now() - 86_400_000),
    });
    await seedTestEvent({
      eventCode: 'EVT-FUTURE',
      dateTime: new Date(Date.now() + 86_400_000),
    });

    const adminRes = await request(app)
      .get('/api/events?includePast=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.events.map((e) => e.eventCode)).toEqual(['EVT-PAST', 'EVT-FUTURE']);

    const userRes = await request(app)
      .get('/api/events?includePast=true')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userRes.status).toBe(200);
    expect(userRes.body.events.map((e) => e.eventCode)).toEqual(['EVT-FUTURE']);
  });

  it('GET /api/events rejects invalid includePast query param with 400', async () => {
    const { accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });

    const res = await request(app)
      .get('/api/events?includePast=maybe')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
  });

  it('GET /api/events/:id returns 200 for valid id, 400 for invalid ObjectId, and 404 when missing', async () => {
    const { accessToken: userToken } = await seedAuthenticatedUser({
      email: 'user@eventra.local',
      role: ROLES.USER,
    });
    const event = await seedTestEvent({ eventCode: 'EVT-DETAIL' });

    const unauthRes = await request(app).get(`/api/events/${event._id}`);
    expect(unauthRes.status).toBe(401);

    const okRes = await request(app)
      .get(`/api/events/${event._id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.event.id).toBe(String(event._id));
    expect(okRes.body.event.eventCode).toBe('EVT-DETAIL');

    for (const invalidId of ['not-an-object-id', 'twelvechars!']) {
      const badRes = await request(app)
        .get(`/api/events/${invalidId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(badRes.status).toBe(400);
      expect(badRes.body.message).toBe('Validation failed');
    }

    const missingRes = await request(app)
      .get('/api/events/507f1f77bcf86cd799439099')
      .set('Authorization', `Bearer ${userToken}`);
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.message).toMatch(/not found/i);
  });
});

describe('Events API integration — GET /api/events/search', () => {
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

  it('requires authentication (401) and is not shadowed by GET /api/events/:id', async () => {
    const unauthRes = await request(app).get('/api/events/search');
    expect(unauthRes.status).toBe(401);

    const { accessToken: userToken } = await seedAuthenticatedUser({
      email: 'user@eventra.local',
      role: ROLES.USER,
    });

    await seedTestEvent({
      eventCode: 'EVT-PAST',
      dateTime: new Date(Date.now() - 86_400_000),
    });
    await seedTestEvent({
      eventCode: 'EVT-UPCOMING-2',
      dateTime: new Date(Date.now() + 172_800_000),
    });
    await seedTestEvent({
      eventCode: 'EVT-UPCOMING-1',
      dateTime: new Date(Date.now() + 86_400_000),
    });

    const res = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e) => e.eventCode)).toEqual([
      'EVT-UPCOMING-1',
      'EVT-UPCOMING-2',
    ]);
  });

  it('filters by name and venue case-insensitively while safely escaping regex special characters', async () => {
    const { accessToken: userToken } = await seedAuthenticatedUser({
      email: 'user@eventra.local',
      role: ROLES.USER,
    });

    await seedTestEvent({
      eventCode: 'EVT-SPECIAL',
      name: 'Synth (Live) [VIP] *2027*',
      venue: 'Indigo Loft (Hall-A)',
      dateTime: new Date(Date.now() + 86_400_000),
    });
    await seedTestEvent({
      eventCode: 'EVT-OTHER',
      name: 'Synth Live VIP 2027',
      venue: 'Main Stadium',
      dateTime: new Date(Date.now() + 172_800_000),
    });

    const nameRes = await request(app)
      .get('/api/events/search')
      .query({ name: '(live) [vip] *2027*' })
      .set('Authorization', `Bearer ${userToken}`);

    expect(nameRes.status).toBe(200);
    expect(nameRes.body.events.map((e) => e.eventCode)).toEqual(['EVT-SPECIAL']);

    const venueRes = await request(app)
      .get('/api/events/search')
      .query({ venue: 'indigo loft (hall' })
      .set('Authorization', `Bearer ${userToken}`);

    expect(venueRes.status).toBe(200);
    expect(venueRes.body.events.map((e) => e.eventCode)).toEqual(['EVT-SPECIAL']);
  });

  it('filters by category, date range, price range, and combined criteria', async () => {
    const { accessToken: userToken } = await seedAuthenticatedUser({
      email: 'user@eventra.local',
      role: ROLES.USER,
    });

    const day10 = '2028-06-10T18:00:00.000Z';
    const day15 = '2028-06-15T19:00:00.000Z';
    const day25 = '2028-06-25T20:00:00.000Z';

    await seedTestEvent({
      eventCode: 'EVT-CON-CHEAP',
      name: 'Indie Acoustic Night',
      venue: 'Bengaluru Arena',
      category: 'concert',
      dateTime: day10,
      ticketPrice: 400,
    });
    await seedTestEvent({
      eventCode: 'EVT-CON-MID',
      name: 'Electronic Pulse',
      venue: 'Bengaluru Dome',
      category: 'concert',
      dateTime: day15,
      ticketPrice: 900,
    });
    await seedTestEvent({
      eventCode: 'EVT-CONF-MID',
      name: 'JS Systems Conf',
      venue: 'Bengaluru Convention',
      category: 'conference',
      dateTime: day15,
      ticketPrice: 900,
    });
    await seedTestEvent({
      eventCode: 'EVT-CON-EXP',
      name: 'Arena Rock Tour',
      venue: 'Mumbai Stadium',
      category: 'concert',
      dateTime: day25,
      ticketPrice: 2500,
    });

    const catRes = await request(app)
      .get('/api/events/search')
      .query({ category: 'Conference' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(catRes.status).toBe(200);
    expect(catRes.body.events.map((e) => e.eventCode)).toEqual(['EVT-CONF-MID']);

    const dateRes = await request(app)
      .get('/api/events/search')
      .query({ startDate: '2028-06-15', endDate: '2028-06-15' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(dateRes.status).toBe(200);
    expect(dateRes.body.events.map((e) => e.eventCode)).toEqual([
      'EVT-CON-MID',
      'EVT-CONF-MID',
    ]);

    const priceRes = await request(app)
      .get('/api/events/search')
      .query({ minPrice: '500', maxPrice: '1000' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(priceRes.status).toBe(200);
    expect(priceRes.body.events.map((e) => e.eventCode)).toEqual([
      'EVT-CON-MID',
      'EVT-CONF-MID',
    ]);

    const combinedRes = await request(app)
      .get('/api/events/search')
      .query({ category: 'concert', venue: 'bengaluru', maxPrice: '800' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(combinedRes.status).toBe(200);
    expect(combinedRes.body.events.map((e) => e.eventCode)).toEqual(['EVT-CON-CHEAP']);
  });

  it('rejects invalid dates/prices, startDate > endDate, and minPrice > maxPrice with 400', async () => {
    const { accessToken: userToken } = await seedAuthenticatedUser({
      email: 'user@eventra.local',
      role: ROLES.USER,
    });

    const invalidQueries = [
      { startDate: 'not-a-date' },
      { endDate: 'invalid-date' },
      { startDate: '2028-06-20', endDate: '2028-06-10' },
      { minPrice: 'abc' },
      { maxPrice: '-50' },
      { minPrice: '1000', maxPrice: '500' },
      { category: 'invalid-category' },
    ];

    for (const query of invalidQueries) {
      const res = await request(app)
        .get('/api/events/search')
        .query(query)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Validation failed');
    }
  });
});

describe('Events API integration — PUT, add-seats & DELETE /api/events/:id', () => {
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

  it('PUT /api/events/:id updates partial or full fields, allows own eventCode, and rejects stealing another code', async () => {
    const { accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });
    const first = await seedTestEvent({ eventCode: 'EVT-ONE', name: 'Original', ticketPrice: 500 });
    await seedTestEvent({ eventCode: 'EVT-TWO', name: 'Second Event' });

    const partialRes = await request(app)
      .put(`/api/events/${first._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: '  evt-one ', name: 'Updated Show', ticketPrice: 950 });

    expect(partialRes.status).toBe(200);
    expect(partialRes.body.event.eventCode).toBe('EVT-ONE');
    expect(partialRes.body.event.name).toBe('Updated Show');
    expect(partialRes.body.event.ticketPrice).toBe(950);

    const stealRes = await request(app)
      .put(`/api/events/${first._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'evt-two' });

    expect(stealRes.status).toBe(409);
    expect(stealRes.body.message).toMatch(/EVT-TWO/i);

    const emptyRes = await request(app)
      .put(`/api/events/${first._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(emptyRes.status).toBe(400);
  });

  it('PUT, add-seats, and DELETE enforce auth (401), admin RBAC (403), valid ObjectId (400), and 404', async () => {
    const { accessToken: userToken } = await seedAuthenticatedUser({
      email: 'user@eventra.local',
      role: ROLES.USER,
    });
    const { accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });
    const event = await seedTestEvent({ eventCode: 'EVT-RBAC' });
    const missingId = '507f1f77bcf86cd799439099';

    expect((await request(app).put(`/api/events/${event._id}`).send({ name: 'X' })).status).toBe(401);
    expect((await request(app).post(`/api/events/${event._id}/add-seats`).send({ seats: 5 })).status).toBe(401);
    expect((await request(app).delete(`/api/events/${event._id}`)).status).toBe(401);

    expect(
      (
        await request(app)
          .put(`/api/events/${event._id}`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ name: 'X' })
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/events/${event._id}/add-seats`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ seats: 5 })
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .delete(`/api/events/${event._id}`)
          .set('Authorization', `Bearer ${userToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .put('/api/events/bad-id')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ name: 'X' })
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/events/bad-id/add-seats')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: 5 })
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .delete('/api/events/bad-id')
          .set('Authorization', `Bearer ${adminToken}`)
      ).status
    ).toBe(400);

    expect(
      (
        await request(app)
          .put(`/api/events/${missingId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ name: 'X' })
      ).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(`/api/events/${missingId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: 5 })
      ).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .delete(`/api/events/${missingId}`)
          .set('Authorization', `Bearer ${adminToken}`)
      ).status
    ).toBe(404);
  });

  it('POST /api/events/:id/add-seats atomically increments seats and rejects invalid counts', async () => {
    const { accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });
    const event = await seedTestEvent({ eventCode: 'EVT-SEATS', seatsAvailable: 25 });

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 }),
      request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 }),
    ]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);

    const afterAdd = await Event.findById(event._id);
    expect(afterAdd.seatsAvailable).toBe(100);

    for (const badBody of [{ seats: 0 }, { seats: -5 }, { seats: 2.5 }, { seats: '10' }, {}]) {
      const badRes = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(badBody);

      expect(badRes.status).toBe(400);
      expect(badRes.body.message).toBe('Validation failed');
    }

    expect((await Event.findById(event._id)).seatsAvailable).toBe(100);
  });

  it('DELETE /api/events/:id blocks when confirmed bookings exist (409) and succeeds when only cancelled or zero bookings exist (200)', async () => {
    const { user, accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });
    const blockedEvent = await seedTestEvent({ eventCode: 'EVT-CONFIRMED' });
    const deletableEvent = await seedTestEvent({ eventCode: 'EVT-CANCELLED-ONLY' });

    await mongoose.connection.collection('bookings').insertMany([
      {
        user: user._id,
        event: blockedEvent._id,
        status: BOOKING_STATUS.CONFIRMED,
        tickets: 2,
      },
      {
        user: user._id,
        event: deletableEvent._id,
        status: BOOKING_STATUS.CANCELLED,
        tickets: 2,
      },
    ]);

    const conflictRes = await request(app)
      .delete(`/api/events/${blockedEvent._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.message).toMatch(/confirmed booking/i);
    expect(await Event.findById(blockedEvent._id)).not.toBeNull();

    const deleteRes = await request(app)
      .delete(`/api/events/${deletableEvent._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.event.id).toBe(String(deletableEvent._id));
    expect(await Event.findById(deletableEvent._id)).toBeNull();
  });

  it('POST /api/events/:id/cancel cancels event, cascades only confirmed bookings, hides from public list/search, and blocks book/add-seats', async () => {
    const { accessToken: adminToken } = await seedAuthenticatedUser({
      email: 'admin@eventra.local',
      role: ROLES.ADMIN,
    });
    const { accessToken: userToken } = await seedAuthenticatedUser({
      email: 'user@eventra.local',
      role: ROLES.USER,
    });
    const { accessToken: otherUserToken } = await seedAuthenticatedUser({
      email: 'user2@eventra.local',
      role: ROLES.USER,
    });

    const targetEvent = await seedTestEvent({
      eventCode: 'EVT-ADMIN-CANCEL',
      name: 'Rainout Show',
      ticketPrice: 1200,
      seatsAvailable: 20,
      dateTime: new Date(Date.now() + 86_400_000),
    });
    const activeEvent = await seedTestEvent({
      eventCode: 'EVT-STILL-ON',
      name: 'Active Show',
      dateTime: new Date(Date.now() + 172_800_000),
    });

    const b1Res = await request(app)
      .post(`/api/events/${targetEvent._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    const b2Res = await request(app)
      .post(`/api/events/${targetEvent._id}/book`)
      .set('Authorization', `Bearer ${otherUserToken}`)
      .send({ tickets: 3 });

    // User 2 cancels their booking first; admin cascade must preserve user-cancelled audit fields
    await request(app)
      .post(`/api/bookings/${b2Res.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);

    // Unauthenticated & non-admin RBAC checks
    expect((await request(app).post(`/api/events/${targetEvent._id}/cancel`)).status).toBe(401);
    expect(
      (
        await request(app)
          .post(`/api/events/${targetEvent._id}/cancel`)
          .set('Authorization', `Bearer ${userToken}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/events/bad-id/cancel')
          .set('Authorization', `Bearer ${adminToken}`)
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/events/507f1f77bcf86cd799439099/cancel')
          .set('Authorization', `Bearer ${adminToken}`)
      ).status
    ).toBe(404);

    const cancelRes = await request(app)
      .post(`/api/events/${targetEvent._id}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.event.status).toBe(EVENT_STATUS.CANCELLED);
    expect(cancelRes.body.event.cancelledAt).toEqual(expect.any(String));
    expect(cancelRes.body.cancelledBookingsCount).toBe(1);

    // Double-cancel returns 409
    const secondCancel = await request(app)
      .post(`/api/events/${targetEvent._id}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(secondCancel.status).toBe(409);

    // Booking records preserved with accurate audit trail & INR totalPrice
    const cascadedBooking = await Booking.findById(b1Res.body.booking.id);
    expect(cascadedBooking.status).toBe(BOOKING_STATUS.CANCELLED);
    expect(cascadedBooking.cancelledBy).toBe(CANCELLATION_ACTORS.ADMIN);
    expect(cascadedBooking.cancellationReason).toBe('Event cancelled by admin');
    expect(cascadedBooking.cancelledAt).toBeInstanceOf(Date);
    expect(cascadedBooking.totalPrice).toBe(2400);
    expect(cascadedBooking.currency).toBe('INR');

    const userCancelledBooking = await Booking.findById(b2Res.body.booking.id);
    expect(userCancelledBooking.cancelledBy).toBe(CANCELLATION_ACTORS.USER);

    // Excluded from public list and search, still visible to admin with ?includePast=true
    const publicList = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(publicList.body.events.map((e) => e.eventCode)).toEqual(['EVT-STILL-ON']);

    const searchList = await request(app)
      .get('/api/events/search')
      .query({ name: 'Show' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(searchList.body.events.map((e) => e.eventCode)).toEqual(['EVT-STILL-ON']);

    const adminList = await request(app)
      .get('/api/events?includePast=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.body.events.map((e) => e.eventCode)).toEqual([
      'EVT-ADMIN-CANCEL',
      'EVT-STILL-ON',
    ]);
    expect(adminList.body.events[0].status).toBe(EVENT_STATUS.CANCELLED);

    // Rejects booking & add-seats on cancelled event
    const bookCancelled = await request(app)
      .post(`/api/events/${targetEvent._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(bookCancelled.status).toBe(409);

    const addSeatsCancelled = await request(app)
      .post(`/api/events/${targetEvent._id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(addSeatsCancelled.status).toBe(409);

    expect(activeEvent).toBeDefined();
  });
});

