import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { ROLES } from '../../src/constants/roles.js';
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

