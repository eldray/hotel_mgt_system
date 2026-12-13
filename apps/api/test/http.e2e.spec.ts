import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/config/prisma.service';

// This boots the REAL AppModule (same module graph the production app.ts
// uses) and sends REAL HTTP requests through the REAL Express pipeline —
// guards, the global ValidationPipe, and routing all execute for real.
// Only PrismaService is swapped for an in-memory fake, since a real
// Prisma client can't run in this sandbox (see README) — every other
// piece of NestJS machinery is genuinely exercised end-to-end.
describe('HTTP layer (real app, fake DB)', () => {
  let app: INestApplication;
  let knownPasswordHash: string;

  const FAKE_USER_ID = 'user-1';
  const FAKE_PROPERTY_ID = 'prop-1';

  const fakePrisma = {
    user: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    tenant: {
      findUnique: jest.fn().mockResolvedValue({ id: 'tenant-1', status: 'ACTIVE' }),
    },
    refreshToken: {
      create: jest.fn().mockResolvedValue({}),
    },
    userProperty: {
      findUnique: jest.fn(),
    },
    property: {
      findMany: jest.fn().mockResolvedValue([{ id: FAKE_PROPERTY_ID, name: 'Test Lodge' }]),
    },
    roomType: {
      findMany: jest.fn().mockResolvedValue([{ id: 'rt-1', name: 'Standard' }]),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({}),
    },
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
    knownPasswordHash = await argon2.hash('correct-password-123');
    // Authenticated requests re-load the account in TenantStatusGuard.
    // Give the fake account a real active tenant, just like a normal tenant user.
    fakePrisma.user.findUnique.mockImplementation(async () => ({
      id: FAKE_USER_ID,
      tenantId: 'tenant-1',
      email: 'test@example.com',
      passwordHash: knownPasswordHash,
      isActive: true,
      isSuperAdmin: false,
      firstName: 'Test',
      lastName: 'User',
    }));

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects an unauthenticated request to a protected route with 401', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/properties');
    expect(res.status).toBe(401);
  });

  it('rejects login with a malformed body (missing password) with 400 — proves the global ValidationPipe runs for real', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com' }); // password missing
    expect(res.status).toBe(400);
  });

  it('rejects login with the wrong password with 401', async () => {
    fakePrisma.user.findUnique.mockResolvedValueOnce({
      id: FAKE_USER_ID,
      email: 'test@example.com',
      passwordHash: knownPasswordHash,
      isActive: true,
      isSuperAdmin: false,
      firstName: 'Test',
      lastName: 'User',
    });
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'totally-wrong' });
    expect(res.status).toBe(401);
  });

  it('logs in successfully with correct credentials and returns a usable access token', async () => {
    fakePrisma.user.findUnique.mockResolvedValueOnce({
      id: FAKE_USER_ID,
      email: 'test@example.com',
      passwordHash: knownPasswordHash,
      isActive: true,
      isSuperAdmin: false,
      firstName: 'Test',
      lastName: 'User',
    });

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'correct-password-123' });

    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe('string');
    expect(res.body.accessToken.length).toBeGreaterThan(10);
    expect(res.body.user.email).toBe('test@example.com');
    // Refresh token should be set as an httpOnly cookie, never in the JSON body.
    expect(res.headers['set-cookie']?.[0]).toMatch(/staymaster_rt=.+HttpOnly/);
    expect(JSON.stringify(res.body)).not.toContain('staymaster_rt');
  });

  it('accepts a valid access token and returns data for a route with no specific permission requirement', async () => {
    fakePrisma.user.findUnique.mockResolvedValueOnce({
      id: FAKE_USER_ID, email: 'test@example.com', passwordHash: knownPasswordHash,
      isActive: true, isSuperAdmin: false, firstName: 'Test', lastName: 'User',
    });
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'correct-password-123' });
    const token = loginRes.body.accessToken;

    const res = await request(app.getHttpServer())
      .get('/api/v1/properties')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('blocks a permission-gated route (403) when the caller\'s role lacks the required permission', async () => {
    fakePrisma.user.findUnique.mockResolvedValueOnce({
      id: FAKE_USER_ID, email: 'test@example.com', passwordHash: knownPasswordHash,
      isActive: true, isSuperAdmin: false, firstName: 'Test', lastName: 'User',
    });
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'correct-password-123' });
    const token = loginRes.body.accessToken;

    // Caller has a role, but it does NOT include 'rooms.view'.
    fakePrisma.userProperty.findUnique.mockResolvedValueOnce({
      role: { permissions: [{ permission: { code: 'guests.view' } }] },
    });

    const res = await request(app.getHttpServer())
      .get(`/api/v1/properties/${FAKE_PROPERTY_ID}/room-types`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('allows a permission-gated route (200) when the caller\'s role DOES include the required permission', async () => {
    fakePrisma.user.findUnique.mockResolvedValueOnce({
      id: FAKE_USER_ID, email: 'test@example.com', passwordHash: knownPasswordHash,
      isActive: true, isSuperAdmin: false, firstName: 'Test', lastName: 'User',
    });
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'correct-password-123' });
    const token = loginRes.body.accessToken;

    fakePrisma.userProperty.findUnique.mockResolvedValueOnce({
      role: { permissions: [{ permission: { code: 'rooms.view' } }] },
    });

    const res = await request(app.getHttpServer())
      .get(`/api/v1/properties/${FAKE_PROPERTY_ID}/room-types`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 'rt-1', name: 'Standard' }]);
  });

  it('rejects an invalid/garbage access token with 401', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/properties')
      .set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });

  it('never leaks a raw internal error to the client (global exception filter)', async () => {
    fakePrisma.user.findUnique.mockRejectedValueOnce(new Error('connection terminated unexpectedly at pg_pool.c:412'));
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'whatever123' });

    expect(res.status).toBe(500);
    expect(res.body.message).not.toMatch(/pg_pool|connection terminated/i);
  });

  it('GET /auth/me returns the authenticated user, and requires a valid token', async () => {
    // No token at all -> 401 (this is what silently broke the "stay logged
    // in after a page refresh" flow until this endpoint existed at all).
    const unauth = await request(app.getHttpServer()).get('/api/v1/auth/me');
    expect(unauth.status).toBe(401);

    fakePrisma.user.findUnique.mockResolvedValueOnce({
      id: FAKE_USER_ID, email: 'test@example.com', passwordHash: knownPasswordHash,
      isActive: true, isSuperAdmin: false, firstName: 'Test', lastName: 'User',
    });
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'correct-password-123' });
    const token = loginRes.body.accessToken;

    fakePrisma.user.findUniqueOrThrow.mockResolvedValueOnce({
      id: FAKE_USER_ID, email: 'test@example.com', firstName: 'Test', lastName: 'User', isSuperAdmin: false,
    });
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body).toEqual({
      id: FAKE_USER_ID, email: 'test@example.com', firstName: 'Test', lastName: 'User', isSuperAdmin: false,
    });
    // Never leak the password hash even if a lazy `return user` slipped in.
    expect(meRes.body.passwordHash).toBeUndefined();
  });
});
