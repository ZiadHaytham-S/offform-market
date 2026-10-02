import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { ServiceUnavailableException } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

describe('Email verification lifecycle', () => {
  let app: INestApplication;
  let replica: MongoMemoryReplSet;
  let db: Connection;
  const codes = new Map<string, string>();
  let failMail = false;
  const send = (path: string, body: object) =>
    request(app.getHttpServer()).post(`/api/auth/${path}`).send(body);
  const email = 'verify@example.test';
  beforeAll(async () => {
    replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    process.env.MONGODB_URI = replica.getUri('otp_test');
    process.env.JWT_SECRET = 'test-jwt-secret-at-least-32-characters';
    process.env.OTP_SECRET = 'test-otp-secret-at-least-32-characters';
    process.env.CHECKOUT_MODE = 'catalog';
    process.env.OBSERVE_APP_KEY = '';
    process.env.OBSERVE_APP_SECRET = '';
    const { AppModule } = await import('../dist/app.module.js');
    const { MailService } = await import('../dist/auth/mail.service.js');
    const { configureApp } = await import('../dist/configure-app.js');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({
        sendVerification: async (email: string, code: string) => {
          if (failMail)
            throw new ServiceUnavailableException('Mail unavailable');
          codes.set(email, code);
        },
      })
      .compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(getConnectionToken());
    await Promise.all(Object.values(db.models).map((model) => model.init()));
  });
  afterAll(async () => {
    await app?.close();
    await replica?.stop();
  });
  it('keeps accounts pending and stores a hash, never the OTP plaintext', async () => {
    const response = await send('register', {
      name: 'Verified Customer',
      email,
      password: 'Secure-password-123',
    }).expect(201);
    expect(response.body.verificationRequired).toBe(true);
    expect(response.body.accessToken).toBeUndefined();
    expect(await db.model('User').countDocuments({ email })).toBe(0);
    const stored = await db
      .model('EmailVerification')
      .findOne({ email })
      .select('+codeHash +passwordHash')
      .lean();
    expect(stored!.codeHash).not.toBe(codes.get(email));
    expect(stored!.codeHash).toHaveLength(64);
    expect(stored!.passwordHash).not.toBe('Secure-password-123');
    await send('login', { email, password: 'Secure-password-123' }).expect(401);
  });
  it('limits resend and rejects wrong codes', async () => {
    await send('resend-code', { email }).expect(429);
    const wrong = codes.get(email) === '000000' ? '999999' : '000000';
    await send('verify-email', { email, code: wrong }).expect(400);
    expect(
      (await db.model('EmailVerification').findOne({ email }))!.attempts,
    ).toBe(1);
  });
  it('replaces old codes after resend and enforces expiry', async () => {
    const old = codes.get(email);
    await db
      .model('EmailVerification')
      .updateOne({ email }, { nextSendAt: new Date(0) });
    await send('resend-code', { email }).expect(201);
    if (old !== codes.get(email))
      await send('verify-email', { email, code: old }).expect(400);
    await db
      .model('EmailVerification')
      .updateOne({ email }, { expiresAt: new Date(0) });
    await send('verify-email', { email, code: codes.get(email) }).expect(400);
    await db
      .model('EmailVerification')
      .updateOne({ email }, { nextSendAt: new Date(0) });
    await send('resend-code', { email }).expect(201);
  });
  it('blocks guessing after five attempts', async () => {
    await db.model('EmailVerification').updateOne({ email }, { attempts: 4 });
    await send('verify-email', { email, code: '000000' }).expect(400);
    await send('verify-email', { email, code: codes.get(email) }).expect(400);
    expect(
      (await db.model('EmailVerification').findOne({ email }))!.attempts,
    ).toBe(5);
  });
  it('activates once and rejects replay, including concurrent requests', async () => {
    await db.model('EmailVerification').updateOne({ email }, { attempts: 0 });
    const body = { email, code: codes.get(email) };
    const responses = await Promise.all([
      send('verify-email', body),
      send('verify-email', body),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 400,
    ]);
    const user = await db.model('User').findOne({ email });
    expect(user!.emailVerifiedAt).toBeTruthy();
    const stored = await db
      .model('EmailVerification')
      .findOne({ email })
      .select('+codeHash +passwordHash');
    expect(stored!.consumedAt).toBeTruthy();
    expect(stored!.codeHash).toBeUndefined();
    expect(stored!.passwordHash).toBeUndefined();
    await send('verify-email', body).expect(400);
    await send('login', { email, password: 'Secure-password-123' }).expect(201);
  });
  it('does not create an account or claim delivery when SMTP fails', async () => {
    failMail = true;
    await send('register', {
      name: 'Delivery Failure',
      email: 'fail@example.test',
      password: 'Secure-password-123',
    }).expect(503);
    expect(
      await db.model('User').countDocuments({ email: 'fail@example.test' }),
    ).toBe(0);
    const pending = await db
      .model('EmailVerification')
      .findOne({ email: 'fail@example.test' });
    expect(pending!.delivered).toBe(false);
    expect(pending!.expiresAt.getTime()).toBe(0);
  });
  it('cannot bypass the per-address email limit by starting registration again', async () => {
    failMail = false;
    const body = {
      name: 'Send Limit',
      email: 'limit@example.test',
      password: 'Secure-password-123',
    };
    await send('register', body).expect(201);
    await db
      .model('EmailVerification')
      .updateOne(
        { email: body.email },
        { sentCount: 5, nextSendAt: new Date(0) },
      );
    await send('register', body).expect(429);
  });
});
