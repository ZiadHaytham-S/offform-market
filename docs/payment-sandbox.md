# Local Stripe Sandbox checkout

Stripe hosted Checkout is implemented. The card choice opens checkout.stripe.com; cash on delivery continues in the application. This integration accepts test keys only and never collects card numbers or CVC in the application.

## One-time setup

1. Rotate the secret key previously shared in chat in Stripe. Use the new Sandbox key.
2. Fill these values in backend/.env. The mode and empty key slots have been prepared; no shared key was copied into the file:

```dotenv
CHECKOUT_MODE=stripe_test
FRONTEND_URL=http://localhost:3000
STRIPE_SECRET_KEY=sk_test_your_new_key
STRIPE_WEBHOOK_SECRET=
```

3. Install the official Stripe CLI, then sign in to the same Stripe account/Sandbox:

```powershell
npm.cmd install -g @stripe/cli
stripe.cmd login
stripe.cmd listen --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed --forward-to http://localhost:3001/api/payments/stripe/webhook
```

4. Copy the whsec_ value printed by stripe listen into STRIPE_WEBHOOK_SECRET in backend/.env. Leave the listener open. Use the CLI signing secret for local forwarding, not a Dashboard endpoint signing secret. Update it if the CLI prints a different value later.
5. Start/restart backend and frontend in separate terminals from the project root:

```powershell
npm.cmd run dev
```

```powershell
npm.cmd run dev:frontend
```

MongoDB must be reachable and support transactions (Atlas or a local replica set). Use http://localhost:3000 consistently. If Next uses another port, update FRONTEND_URL and restart the backend. Card checkout is offered only when both Stripe settings are populated.

## Test the complete flow

1. Sign in with a verified account, add a product and open checkout.
2. Enter delivery details and choose Visa / Mastercard (Stripe Sandbox).
3. Click Continue to Stripe.
4. For success use 4242 4242 4242 4242, expiry 12/34, CVC 123, and a test name/email.
5. For a decline use 4000 0000 0000 0002. Stripe shows the decline and lets you retry without confirming the order.
6. Return through Stripe's back link to cancel; the app expires the session and restores stock. Closing the tab leaves the reservation until Stripe expires the session (one hour).
7. On success, the result page confirms the order and clears the bag only after the backend verifies payment. Check the order in the account and the test transaction in Stripe.

The webhook verifies the raw-body signature. Server reconciliation also retrieves current session state on return and every minute, including after backend restart, so missed local callbacks can recover. Amount, currency, order reference and Sandbox mode must match. Duplicate callbacks do not deduct or restore stock twice. If Stripe is unavailable, reservations remain pending until reconciliation succeeds.

Checkout creates an idempotent pending order and Stripe session, then reserves stock transactionally before exposing the redirect URL. Session-creation failures do not reserve stock. Paid Stripe orders cannot be cancelled through the existing admin cancellation action because that action does not implement refunds.

## Deployment later

Set FRONTEND_URL to the deployed frontend, register an HTTPS webhook at <backend>/api/payments/stripe/webhook, and replace the CLI signing secret with that endpoint's secret in the hosting environment. Keep stripe_test and test keys for a public portfolio demo. Never put secrets in NEXT_PUBLIC_* variables or commit .env.

## Verification and limits

Automated tests use an isolated MongoDB replica set and mocked Stripe network responses, with real Stripe signature generation/verification. They cover repeated checkout, valid/invalid signatures, amount mismatch, duplicate callbacks, ownership checks, cancellation/restocking, and forged success rejection. UI tests cover the card choice and successful/cancelled return states. A real Sandbox transaction still requires the owner's new test key and CLI webhook secret.

Official references:
- https://docs.stripe.com/checkout/quickstart
- https://docs.stripe.com/testing
- https://docs.stripe.com/cli
- https://docs.stripe.com/webhooks/signature
