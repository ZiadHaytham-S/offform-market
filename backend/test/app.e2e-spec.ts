import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';

// Compile first so Nest receives TypeScript's emitted decorator metadata.
describe('Store API with an isolated MongoDB replica set', () => {
  let app: INestApplication;
  let replica: MongoMemoryReplSet;
  let db: Connection;
  let customer: string;
  let admin: string;
  let productId: string;
  const codes = new Map<string, string>();
  const address = {
    customerName: 'Demo Customer',
    phone: '01012345678',
    governorate: 'Cairo',
    city: 'Nasr City',
    address: '10 Demo Street, apartment 2',
  };
  const checkout = (
    quantity = 1,
    paymentResult = 'cash_on_delivery',
    requestId = randomUUID(),
  ) => ({
    requestId,
    items: [{ productId, size: 'M', quantity }],
    shippingAddress: address,
    paymentResult,
  });
  const postOrder = (body: object) =>
    request(app.getHttpServer())
      .post('/api/orders/checkout/demo')
      .auth(customer, { type: 'bearer' })
      .send(body);
  const stock = async () =>
    (await db.model('Product').findById(productId)).variants[0].stock;

  beforeAll(async () => {
    replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    process.env.MONGODB_URI = replica.getUri('offform_test');
    process.env.JWT_SECRET = 'isolated-test-secret-with-at-least-32-characters';
    process.env.OTP_SECRET = 'isolated-otp-secret-with-at-least-32-characters';
    process.env.CHECKOUT_MODE = 'demo';
    process.env.OBSERVE_APP_KEY = '';
    process.env.OBSERVE_APP_SECRET = '';
    const { AppModule } = await import('../dist/app.module.js');
    const { configureApp } = await import('../dist/configure-app.js');
    const { MailService } = await import('../dist/auth/mail.service.js');
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailService)
      .useValue({
        sendVerification: async (email: string, code: string) => {
          codes.set(email, code);
        },
      })
      .compile();
    app = module.createNestApplication({ rawBody: true });
    configureApp(app);
    await app.init();
    db = app.get(getConnectionToken());
    await Promise.all(Object.values(db.models).map((model) => model.init()));
    const user = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Customer',
        email: 'customer@example.test',
        password: 'customer-password-123',
      })
      .expect(201);
    expect(user.body.accessToken).toBeUndefined();
    const verifiedCustomer = await request(app.getHttpServer())
      .post('/api/auth/verify-email')
      .send({
        email: 'customer@example.test',
        code: codes.get('customer@example.test'),
      })
      .expect(201);
    customer = verifiedCustomer.body.accessToken;
    const owner = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Owner',
        email: 'owner@example.test',
        password: 'owner-password-123',
      })
      .expect(201);
    await db
      .model('User')
      .updateOne({ email: 'owner@example.test' }, { role: 'admin' });
    expect(owner.body.accessToken).toBeUndefined();
    const verifiedOwner = await request(app.getHttpServer())
      .post('/api/auth/verify-email')
      .send({
        email: 'owner@example.test',
        code: codes.get('owner@example.test'),
      })
      .expect(201);
    await db
      .model('User')
      .updateOne({ email: 'owner@example.test' }, { role: 'admin' });
    admin = verifiedOwner.body.accessToken;
  });
  beforeEach(async () => {
    await db.model('Order').deleteMany({});
    await db.model('Product').deleteMany({});
    const product = await db.model('Product').create({
      name: 'Test tee',
      nameAr: 'تيشيرت',
      slug: 'test-tee',
      department: 'men',
      price: 1250.25,
      image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab',
      variants: [{ size: 'M', stock: 5 }],
    });
    productId = product._id.toString();
  });
  afterAll(async () => {
    await app?.close();
    await replica?.stop();
  });

  it('rejects guest checkout and customer administration', async () => {
    await request(app.getHttpServer())
      .post('/api/orders/checkout/demo')
      .send(checkout())
      .expect(401);
    await request(app.getHttpServer())
      .get('/api/admin/products')
      .auth(customer, { type: 'bearer' })
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/admin/products')
      .auth(admin, { type: 'bearer' })
      .expect(200);
  });
  it('uses server prices and safely replays checkout without reserving stock twice', async () => {
    const body = checkout(2);
    const first = await postOrder(body).expect(201);
    expect(first.body.total).toBe(2590.5);
    expect(first.body.requestHash).toBeUndefined();
    expect(await stock()).toBe(3);
    const replay = await postOrder(body).expect(201);
    expect(replay.body._id).toBe(first.body._id);
    expect(await stock()).toBe(3);
    expect(await db.model('Order').countDocuments()).toBe(1);
    await postOrder({ ...body, paymentResult: 'success' }).expect(409);
  });
  it('keeps stock for declined payments and blocks fulfilment', async () => {
    const order = await postOrder(checkout(2, 'declined')).expect(201);
    expect(order.body.status).toBe('payment_failed');
    expect(await stock()).toBe(5);
    await request(app.getHttpServer())
      .patch(`/api/admin/orders/${order.body._id}/status`)
      .auth(admin, { type: 'bearer' })
      .send({ status: 'processing' })
      .expect(400);
  });
  it('rejects unavailable quantities without creating an order', async () => {
    await postOrder(checkout(6)).expect(400);
    expect(await stock()).toBe(5);
    expect(await db.model('Order').countDocuments()).toBe(0);
  });
  it('prevents overselling under concurrent checkout', async () => {
    const responses = await Promise.all([
      postOrder(checkout(4)),
      postOrder(checkout(4)),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 400]);
    expect(await stock()).toBe(1);
    expect(await db.model('Order').countDocuments()).toBe(1);
  });
  it('handles concurrent retries using one checkout reference', async () => {
    const body = checkout(5);
    const responses = await Promise.all([postOrder(body), postOrder(body)]);
    expect(responses.map((r) => r.status)).toEqual([201, 201]);
    expect(responses[0].body._id).toBe(responses[1].body._id);
    expect(await stock()).toBe(0);
  });
  it('restores cancelled stock exactly once and forbids reopening', async () => {
    const order = await postOrder(checkout(2)).expect(201);
    const cancel = () =>
      request(app.getHttpServer())
        .patch(`/api/admin/orders/${order.body._id}/status`)
        .auth(admin, { type: 'bearer' })
        .send({ status: 'cancelled' });
    const responses = await Promise.all([cancel(), cancel()]);
    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    expect(await stock()).toBe(5);
    await request(app.getHttpServer())
      .patch(`/api/admin/orders/${order.body._id}/status`)
      .auth(admin, { type: 'bearer' })
      .send({ status: 'processing' })
      .expect(400);
  });
  it('enforces fulfilment transitions and marks COD paid on delivery', async () => {
    const order = await postOrder(checkout()).expect(201);
    const change = (status: string) =>
      request(app.getHttpServer())
        .patch(`/api/admin/orders/${order.body._id}/status`)
        .auth(admin, { type: 'bearer' })
        .send({ status });
    await change('delivered').expect(400);
    await change('processing').expect(200);
    await change('shipped').expect(200);
    const delivered = await change('delivered').expect(200);
    expect(delivered.body.paymentStatus).toBe('succeeded');
    await change('cancelled').expect(400);
    expect(await stock()).toBe(4);
  });
  it('validates addresses, duplicate lines, unknown input and identifiers', async () => {
    const withoutAddress: Record<string, unknown> = checkout();
    delete withoutAddress.shippingAddress;
    await postOrder(withoutAddress).expect(400);
    await postOrder({
      ...checkout(),
      shippingAddress: { ...address, phone: 'abc' },
    }).expect(400);
    const body = checkout();
    await postOrder({ ...body, items: [...body.items, ...body.items] }).expect(
      400,
    );
    await postOrder({ ...checkout(), total: 1 }).expect(400);
    await request(app.getHttpServer())
      .patch('/api/admin/products/not-an-id')
      .auth(admin, { type: 'bearer' })
      .send({ price: 1 })
      .expect(400);
  });
  it('keeps customer history private', async () => {
    await postOrder(checkout()).expect(201);
    const own = await request(app.getHttpServer())
      .get('/api/orders/mine')
      .auth(customer, { type: 'bearer' })
      .expect(200);
    const other = await request(app.getHttpServer())
      .get('/api/orders/mine')
      .auth(admin, { type: 'bearer' })
      .expect(200);
    expect(own.body).toHaveLength(1);
    expect(other.body).toHaveLength(0);
  });
  it('rejects forged roles, hides password hashes, and checks credentials', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Forged',
        email: 'forged@example.test',
        password: 'valid-password-123',
        role: 'admin',
      })
      .expect(400);
    const valid = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'CUSTOMER@example.test',
        password: 'customer-password-123',
      })
      .expect(201);
    expect(valid.body.user.passwordHash).toBeUndefined();
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'customer@example.test', password: 'wrong-password' })
      .expect(401);
  });

  it('lets admins create, edit, archive and restore products with validation', async () => {
    const payload = {
      name: 'New piece',
      nameAr: 'قطعة جديدة',
      slug: 'new-piece',
      department: 'women',
      price: 950,
      image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab',
      variants: [{ size: 'S', stock: 3 }],
      active: true,
    };
    const create = (body: object) =>
      request(app.getHttpServer())
        .post('/api/admin/products')
        .auth(admin, { type: 'bearer' })
        .send(body);
    const gallery = [
      'https://images.unsplash.com/photo-1598033129183-c4f50c736f10',
    ];
    const product = await create({ ...payload, images: gallery }).expect(201);
    expect(product.body.images).toEqual(gallery);
    await create({
      ...payload,
      slug: 'invalid-gallery',
      images: ['https://untrusted.example/photo.jpg'],
    }).expect(400);
    await create({
      ...payload,
      slug: 'duplicate-gallery',
      images: [gallery[0], gallery[0]],
    }).expect(400);
    await create(payload).expect(409);
    await create({
      ...payload,
      slug: 'invalid-sizes',
      variants: [...payload.variants, ...payload.variants],
    }).expect(400);
    await create({
      ...payload,
      slug: 'invalid-image',
      image: 'https://untrusted.example/image.jpg',
    }).expect(400);
    await request(app.getHttpServer())
      .patch(`/api/admin/products/${product.body._id}`)
      .auth(admin, { type: 'bearer' })
      .send({ price: 999, images: [] })
      .expect(200);
    await request(app.getHttpServer())
      .delete(`/api/admin/products/${product.body._id}`)
      .auth(admin, { type: 'bearer' })
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/products/new-piece')
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/api/admin/products/${product.body._id}`)
      .auth(admin, { type: 'bearer' })
      .send({ active: true })
      .expect(200);
    const restored = await request(app.getHttpServer())
      .get('/api/products/new-piece')
      .expect(200);
    expect(restored.body.price).toBe(999);
    expect(restored.body.images).toEqual([]);
  });

  it('supports account-free portfolio cash and card simulations with explicit test order flags', async () => {
    const config = app.get(ConfigService);
    config.set('CHECKOUT_MODE', 'portfolio');
    await db
      .model('Product')
      .updateOne({ _id: productId }, { $set: { 'variants.0.stock': 20 } });
    try {
      const options = await request(app.getHttpServer())
        .get('/api/orders/options')
        .expect(200);
      expect(options.body.paymentMethods).toEqual([
        'cash_on_delivery',
        'success',
        'declined',
      ]);
      const card = checkout(1, 'success');
      const approved = await postOrder(card).expect(201);
      expect(approved.body).toMatchObject({
        isTest: true,
        paymentMethod: 'demo_card',
        paymentStatus: 'succeeded',
        status: 'confirmed',
      });
      await postOrder(card).expect(201);
      expect(await stock()).toBe(19);
      const declined = await postOrder(checkout(1, 'declined')).expect(201);
      expect(declined.body).toMatchObject({
        isTest: true,
        paymentStatus: 'declined',
        status: 'payment_failed',
      });
      expect(await stock()).toBe(19);
      const cash = await postOrder(checkout()).expect(201);
      expect(cash.body).toMatchObject({
        isTest: true,
        paymentMethod: 'cash_on_delivery',
        paymentStatus: 'pending',
      });
      expect(await stock()).toBe(18);
    } finally {
      config.set('CHECKOUT_MODE', 'demo');
    }
  });

  it('exposes safe account details and rejects guest access or role/email tampering', async () => {
    await request(app.getHttpServer()).get('/api/account').expect(401);
    const profile = await request(app.getHttpServer())
      .get('/api/account')
      .auth(customer, { type: 'bearer' })
      .expect(200);
    expect(profile.body.email).toBe('customer@example.test');
    expect(profile.body.passwordHash).toBeUndefined();
    expect(profile.body.tokenVersion).toBeUndefined();
    await request(app.getHttpServer())
      .patch('/api/account')
      .auth(customer, { type: 'bearer' })
      .send({ name: 'Updated Customer', role: 'admin' })
      .expect(400);
    await request(app.getHttpServer())
      .patch('/api/account')
      .auth(customer, { type: 'bearer' })
      .send({ name: 'Updated Customer', email: 'unverified@example.test' })
      .expect(400);
    const changed = await request(app.getHttpServer())
      .patch('/api/account')
      .auth(customer, { type: 'bearer' })
      .send({ name: 'Updated Customer' })
      .expect(200);
    expect(changed.body.name).toBe('Updated Customer');
    const me = await request(app.getHttpServer())
      .get('/api/auth/me')
      .auth(customer, { type: 'bearer' })
      .expect(200);
    expect(me.body.name).toBe('Updated Customer');
  });

  it('keeps address ownership private and maintains a valid default through edits and deletion', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/account/addresses')
      .auth(customer, { type: 'bearer' })
      .send({ ...address, label: 'Home' })
      .expect(201);
    const id = first.body.addresses[0].id;
    expect(first.body.defaultAddressId).toBe(id);
    await request(app.getHttpServer())
      .patch(`/api/account/addresses/${id}`)
      .auth(admin, { type: 'bearer' })
      .send({ ...address, label: 'Wrong owner' })
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/api/account/addresses/${id}`)
      .auth(admin, { type: 'bearer' })
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/account/addresses/${id}/default`)
      .auth(admin, { type: 'bearer' })
      .expect(404);
    await request(app.getHttpServer())
      .post('/api/account/addresses')
      .auth(customer, { type: 'bearer' })
      .send({ ...address, label: 'Bad', phone: 'abc' })
      .expect(400);
    const second = await request(app.getHttpServer())
      .post('/api/account/addresses')
      .auth(customer, { type: 'bearer' })
      .send({ ...address, label: 'Work', isDefault: true })
      .expect(201);
    const work = second.body.addresses.find(
      (item: { id: string }) => item.id !== id,
    ).id;
    expect(second.body.defaultAddressId).toBe(work);
    const updated = await request(app.getHttpServer())
      .patch(`/api/account/addresses/${work}`)
      .auth(customer, { type: 'bearer' })
      .send({ ...address, city: 'Alexandria', label: 'Office' })
      .expect(200);
    expect(
      updated.body.addresses.find((item: { id: string }) => item.id === work)
        .city,
    ).toBe('Alexandria');
    const removed = await request(app.getHttpServer())
      .delete(`/api/account/addresses/${work}`)
      .auth(customer, { type: 'bearer' })
      .expect(200);
    expect(removed.body.defaultAddressId).toBe(id);
    const empty = await request(app.getHttpServer())
      .delete(`/api/account/addresses/${id}`)
      .auth(customer, { type: 'bearer' })
      .expect(200);
    expect(empty.body.addresses).toEqual([]);
    expect(empty.body.defaultAddressId).toBeNull();
  });

  it('enforces the address limit under concurrent additions', async () => {
    const user = await db
      .model('User')
      .findOne({ email: 'customer@example.test' });
    const saved = Array.from({ length: 9 }, (_, index) => ({
      ...address,
      id: randomUUID(),
      label: `Address ${index}`,
    }));
    await db
      .model('User')
      .updateOne(
        { _id: user._id },
        { $set: { addresses: saved, defaultAddressId: saved[0].id } },
      );
    const responses = await Promise.all(
      [1, 2].map((index) =>
        request(app.getHttpServer())
          .post('/api/account/addresses')
          .auth(customer, { type: 'bearer' })
          .send({ ...address, label: `Extra ${index}` }),
      ),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 400,
    ]);
    expect((await db.model('User').findById(user._id)).addresses).toHaveLength(
      10,
    );
    await db
      .model('User')
      .updateOne(
        { _id: user._id },
        { $set: { addresses: [], defaultAddressId: null } },
      );
  });

  it('requires the current password and invalidates old sessions after a password change', async () => {
    const wrong = {
      currentPassword: 'wrong-password',
      newPassword: 'New-customer-password-123',
    };
    await request(app.getHttpServer())
      .post('/api/account/password')
      .auth(customer, { type: 'bearer' })
      .send(wrong)
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/account')
      .auth(customer, { type: 'bearer' })
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/account/password')
      .auth(customer, { type: 'bearer' })
      .send({ ...wrong, currentPassword: 'customer-password-123' })
      .expect(201);
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .auth(customer, { type: 'bearer' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'customer@example.test',
        password: 'customer-password-123',
      })
      .expect(401);
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'customer@example.test', password: wrong.newPassword })
      .expect(201);
    customer = login.body.accessToken;
    await request(app.getHttpServer())
      .get('/api/account')
      .auth(customer, { type: 'bearer' })
      .expect(200);
  });

  it('provides brand and subcategory images from active products', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products/catalog/taxonomy')
      .expect(200);
    expect(response.body.brands[0].image).toMatch(
      /^https:\/\/images.unsplash.com\//,
    );
    expect(response.body.subcategories[0].image).toBe(
      response.body.brands[0].image,
    );
  });

  it('reserves Stripe stock once, verifies webhooks, confirms once and restores cancelled reservations', async () => {
    const { StripeService } = await import('../dist/orders/stripe.service.js');
    const service = app.get(StripeService);
    const config = app.get(ConfigService);
    const sdk = new Stripe('sk_test_isolated');
    const sessions = new Map<string, Stripe.Checkout.Session>();
    const fake = {
      webhooks: sdk.webhooks,
      checkout: { sessions: {
        create: vi.fn(async (params: Stripe.Checkout.SessionCreateParams) => {
          const id = `cs_test_${params.client_reference_id}`;
          const checkout = { id, mode: 'payment', livemode: false, status: 'open', payment_status: 'unpaid',
            currency: 'egp', amount_total: params.line_items!.reduce((sum, item) => sum + item.quantity! * item.price_data!.unit_amount!, 0),
            client_reference_id: params.client_reference_id, metadata: params.metadata,
            url: `https://checkout.stripe.com/c/pay/${id}` } as Stripe.Checkout.Session;
          sessions.set(id, checkout); return checkout;
        }),
        retrieve: vi.fn(async (id: string) => sessions.get(id)!),
        expire: vi.fn(async (id: string) => { const session = sessions.get(id)!; session.status = 'expired'; return session; }),
      } },
    };
    const spy = vi.spyOn(service as unknown as { client(): unknown }, 'client').mockReturnValue(fake);
    config.set('CHECKOUT_MODE', 'stripe_test');
    config.set('STRIPE_WEBHOOK_SECRET', 'whsec_isolated');
    const start = (body: object) => request(app.getHttpServer()).post('/api/payments/stripe/checkout').auth(customer, { type: 'bearer' }).send(body);
    try {
      await db.model('Product').updateOne({ _id: productId }, { $set: { 'variants.0.stock': 10, active: true } });
      const { paymentResult: _ignored, ...body } = checkout();
      void _ignored;
      await start({ ...body, total: 1 }).expect(400);
      const first = await start(body).expect(201);
      expect(await stock()).toBe(9);
      const replay = await start(body).expect(201);
      expect(replay.body.url).toBe(first.body.url);
      expect(await stock()).toBe(9);
      expect(fake.checkout.sessions.create).toHaveBeenCalledTimes(1);
      const checkoutSession = [...sessions.values()][0];
      const event = JSON.stringify({ id: 'evt_isolated', type: 'checkout.session.completed', livemode: false, data: { object: checkoutSession } });
      const signature = sdk.webhooks.generateTestHeaderString({ payload: event, secret: 'whsec_isolated' });
      await request(app.getHttpServer()).post('/api/payments/stripe/webhook').set('stripe-signature', 'invalid').set('Content-Type', 'application/json').send(event).expect(400);
      checkoutSession.payment_status = 'paid'; checkoutSession.status = 'complete';
      checkoutSession.amount_total! += 1;
      await request(app.getHttpServer()).post('/api/payments/stripe/webhook').set('stripe-signature', signature).set('Content-Type', 'application/json').send(event).expect(400);
      checkoutSession.amount_total! -= 1;
      for (let i = 0; i < 2; i++) await request(app.getHttpServer()).post('/api/payments/stripe/webhook').set('stripe-signature', signature).set('Content-Type', 'application/json').send(event).expect(200);
      const order = await db.model('Order').findById(first.body.orderId);
      expect(order.status).toBe('confirmed'); expect(order.paymentStatus).toBe('succeeded'); expect(await stock()).toBe(9);
      await request(app.getHttpServer()).get(`/api/payments/stripe/orders/${first.body.orderId}`).auth(admin, { type: 'bearer' }).expect(404);
      const second = await start({ ...body, requestId: randomUUID() }).expect(201);
      expect(await stock()).toBe(8);
      for (let i = 0; i < 2; i++) await request(app.getHttpServer()).post(`/api/payments/stripe/orders/${second.body.orderId}/cancel`).auth(customer, { type: 'bearer' }).expect(201);
      expect(await stock()).toBe(9);
      expect((await db.model('Order').findById(second.body.orderId)).status).toBe('payment_failed');
      await postOrder(checkout(1, 'success')).expect(400);
    } finally { spy.mockRestore(); config.set('CHECKOUT_MODE', 'demo'); config.set('STRIPE_WEBHOOK_SECRET', ''); }
  });

  it('rate-limits repeated sign-in attempts', async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 11; attempt++) {
      const response = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'missing@example.test', password: 'wrong-password' });
      statuses.push(response.status);
    }
    expect(statuses).toContain(429);
  });

  it('rejects forged card success in COD mode and blocks ordering in catalogue mode', async () => {
    const config = app.get(ConfigService);
    try {
      config.set('CHECKOUT_MODE', 'cod');
      await postOrder(checkout(1, 'success')).expect(400);
      const cod = await postOrder(checkout()).expect(201);
      expect(cod.body.paymentStatus).toBe('pending');
      config.set('CHECKOUT_MODE', 'catalog');
      await postOrder(checkout()).expect(403);
    } finally {
      config.set('CHECKOUT_MODE', 'demo');
    }
  });
});
