# Vercel deployment

The storefront and NestJS API are separate Vercel projects connected to this GitHub repository.

| Project | Repository root directory | Production URL |
| --- | --- | --- |
| `offform-market` | `frontend` | https://offform-market.vercel.app |
| `offform-api` | `backend` | https://offform-api.vercel.app/api |

The storefront's production `API_URL` is `https://offform-api.vercel.app/api`. The backend's `FRONTEND_URL` is `https://offform-market.vercel.app`. All database, authentication, SMTP and Stripe credentials belong in the backend project's sensitive environment variables. `.env` files are excluded from Git and deployment uploads.

The backend uses Node.js 24 and `npm run build:vercel`. This compiles TypeScript with decorator metadata, bundles NestJS into an ESM function through Vercel's Build Output API, and traces Mongoose files without bundling its CommonJS internals. This avoids Vercel's disabled `require(ESM)` support when legacy NestJS companion packages load NestJS 12. Swagger's static assets are included in the function.

The current checkout configuration uses Stripe Sandbox (`CHECKOUT_MODE=stripe_test`), not live payments. The Sandbox webhook URL is `https://offform-api.vercel.app/api/payments/stripe/webhook`, with these enabled events:

- `checkout.session.completed`
- `checkout.session.expired`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`

Its signing secret must match the backend's `STRIPE_WEBHOOK_SECRET`. The local Stripe CLI forwarding secret is a separate value. Background timers do not run continuously in serverless hosting; payment updates should arrive through this webhook.

Push changes to `main` to build both projects through Vercel's Git integration. Updating production environment variables requires a new deployment before the running application receives them. Preview deployments have no production credentials configured.

Run the read-only checks against production:

```powershell
$env:SMOKE_ORIGIN='https://offform-market.vercel.app'
node scripts/smoke-demo.mjs
```

This checks public routes, catalogue data, checkout options and denied anonymous access without sending email or creating orders. Real inbox delivery and a complete Stripe Sandbox card checkout require separate end-to-end verification.
