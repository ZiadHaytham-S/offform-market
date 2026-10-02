export function validateEnvironment(config: Record<string, unknown>) {
  const uri = String(config.MONGODB_URI || '');
  const secret = String(config.JWT_SECRET || '');
  const port = Number(config.PORT || 3001);
  const mode = String(config.CHECKOUT_MODE || 'catalog');
  const otpSecret = String(config.OTP_SECRET || '');
  if (
    otpSecret &&
    (otpSecret.length < 32 || otpSecret.startsWith('replace-with-'))
  )
    throw new Error(
      'OTP_SECRET must be a unique random value of at least 32 characters, or empty to use JWT_SECRET.',
    );
  if (!['catalog', 'cod', 'demo', 'portfolio', 'stripe_test'].includes(mode))
    throw new Error('CHECKOUT_MODE must be catalog, cod, demo, portfolio or stripe_test.');
  if (config.STRIPE_SECRET_KEY && !String(config.STRIPE_SECRET_KEY).startsWith('sk_test_'))
    throw new Error('Only a Stripe Sandbox sk_test_ key is supported.');
  if (config.STRIPE_WEBHOOK_SECRET && !String(config.STRIPE_WEBHOOK_SECRET).startsWith('whsec_'))
    throw new Error('STRIPE_WEBHOOK_SECRET must start with whsec_.');
  if (config.NODE_ENV === 'production' && mode === 'demo')
    throw new Error('Simulated checkout cannot run in production.');
  if (!/^mongodb(?:\+srv)?:\/\//.test(uri))
    throw new Error(
      'Set MONGODB_URI to a MongoDB replica-set connection string.',
    );
  if (secret.length < 32 || secret.startsWith('replace-with-'))
    throw new Error(
      'Set JWT_SECRET to a unique random value of at least 32 characters.',
    );
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('PORT must be between 1 and 65535.');
  return { ...config, PORT: port };
}
