import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';

const email = `automated-${Date.now()}@gmail.com`;
const password = 'Testpass1!';
let sessionCookie = '';

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

describe('API integration (live local Postgres + Mailpit)', () => {
  it('GET /api/health responds ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api/auth/me requires a session', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('signup rejects a weak password', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email, fullName: 'Test User', password: 'weakpass',
    });
    expect(res.status).toBe(400);
  });

  it('signup rejects a disposable email domain', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'someone@mailinator.com', fullName: 'Test User', password,
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/disposable/i);
  });

  it('signup creates a user, personal workspace and verification token', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email, fullName: 'Automated Test User', password,
    });
    expect(res.status).toBe(201);
    const user = await prisma.user.findUnique({ where: { email }, include: { memberships: true, verificationTokens: true } });
    expect(user).not.toBeNull();
    expect(user!.memberships).toHaveLength(1);
    expect(user!.verificationTokens).toHaveLength(1);
  });

  it('login is blocked until the email is verified', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(403);
    expect(res.body.requiresVerification).toBe(true);
  });

  it('login rejects a wrong password', async () => {
    await prisma.user.update({ where: { email }, data: { emailVerified: new Date() } });
    const res = await request(app).post('/api/auth/login').send({ email, password: 'Wrongpass1!' });
    expect(res.status).toBe(401);
  });

  it('verified user logs in and receives a session cookie', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    const cookies = res.headers['set-cookie'] as string[];
    expect(cookies.join(' ')).toContain('relay_session=');
    sessionCookie = cookies[0].split(';')[0];
  });

  it('GET /api/auth/me returns the authenticated user', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', sessionCookie);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(email);
  });

  it('GET /api/meetings/schedule returns 200 (route-shadowing regression)', async () => {
    const res = await request(app).get('/api/meetings/schedule').set('Cookie', sessionCookie);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('meeting mutation endpoints reject unauthenticated callers', async () => {
    expect((await request(app).post('/api/meetings/agenda')
      .send({ roomName: 'test-room', agenda: [] })).status).toBe(401);
    expect((await request(app).post('/api/meetings/participant-metadata')
      .send({ roomName: 'test-room', identity: 'x', metadata: {} })).status).toBe(401);
    expect((await request(app).post('/api/meetings/translate')
      .send({ text: 'hi', targets: ['es'] })).status).toBe(401);
  });

  it('cross-workspace queries are rejected for non-members', async () => {
    expect((await request(app).get('/api/meetings/schedule?workspaceId=not-a-member')
      .set('Cookie', sessionCookie)).status).toBe(403);
    expect((await request(app).get('/api/statistics?workspaceId=not-a-member')
      .set('Cookie', sessionCookie)).status).toBe(403);
  });
});
