import { validateEnvironment } from './environment.js';
const valid = {
  MONGODB_URI: 'mongodb://127.0.0.1/offform',
  JWT_SECRET: 'a-unique-test-secret-at-least-32-characters',
};
describe('Startup configuration', () => {
  it('allows Stripe Sandbox but rejects live keys and invalid webhook secrets', () => {
    expect(() => validateEnvironment({ ...valid, CHECKOUT_MODE: 'stripe_test', STRIPE_SECRET_KEY: 'sk_test_example', STRIPE_WEBHOOK_SECRET: 'whsec_example' })).not.toThrow();
    expect(() => validateEnvironment({ ...valid, STRIPE_SECRET_KEY: 'sk_live_example' })).toThrow('Sandbox');
    expect(() => validateEnvironment({ ...valid, STRIPE_WEBHOOK_SECRET: 'invalid' })).toThrow('whsec_');
  });
  it('rejects missing or placeholder secrets before starting the API', () => {
    expect(() => validateEnvironment({ ...valid, JWT_SECRET: '' })).toThrow(
      'JWT_SECRET',
    );
    expect(() =>
      validateEnvironment({
        ...valid,
        JWT_SECRET: 'replace-with-a-random-secret-at-least-32-characters-long',
      }),
    ).toThrow('JWT_SECRET');
  });
  it('rejects invalid database URLs and ports', () => {
    expect(() =>
      validateEnvironment({ ...valid, MONGODB_URI: 'https://example.test' }),
    ).toThrow('MONGODB_URI');
    expect(() => validateEnvironment({ ...valid, PORT: 'not-a-port' })).toThrow(
      'PORT',
    );
  });
  it('normalizes the configured port', () => {
    expect(validateEnvironment({ ...valid, PORT: '3002' }).PORT).toBe(3002);
  });
  it('allows explicit portfolio simulation in production but rejects local demo mode', () => {
    expect(() =>
      validateEnvironment({
        ...valid,
        NODE_ENV: 'production',
        CHECKOUT_MODE: 'portfolio',
      }),
    ).not.toThrow();
    expect(() =>
      validateEnvironment({
        ...valid,
        NODE_ENV: 'production',
        CHECKOUT_MODE: 'demo',
      }),
    ).toThrow();
  });
});
