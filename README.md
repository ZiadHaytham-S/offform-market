# OFFFORM Market

A multi-category e-commerce portfolio built with **Next.js, React, TypeScript, NestJS on Node.js, and MongoDB Atlas**. The store includes a searchable catalogue, category and brand directories, product options, a persistent bag, email-verified registration, customer order tracking and a private administration dashboard.

## Run locally with Atlas

Use Node.js 24.15 or newer. Configure `backend/.env` from the example, then:

```powershell
npm.cmd run setup
npm.cmd --prefix backend run seed
npm.cmd run dev
```

This starts the backend only. In a second terminal at the repository root, run `npm run dev:frontend`. Open **http://localhost:3000**. Swagger is at **http://localhost:3001/api/docs**. The backend uses the persistent database in `backend/.env`. Admin credentials are read from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in that private file.

`npm run start:dev` at the root also starts only the backend. Inside `backend`, its `start:dev` script first builds the API, then uses `concurrently` to run the TypeScript compiler in watch mode alongside Node running the compiled JavaScript. Node restarts when compiled code or `backend/.env` changes. The frontend runs separately with `npm run dev` inside `frontend`. `npm run start:prod` inside `backend` explicitly sets production mode and runs the compiled API; run `npm run build` first.

Configure `frontend/.env.local` from its example if the backend API address changes. It uses server-only `API_URL`; database and SMTP credentials must never be put in `NEXT_PUBLIC_*` variables.

## Storefront

- Homepage with category tiles, curated products, collection brands and multiple product sections.
- 40 editable starter products across electronics, fashion, home, beauty, sports and accessories.
- Six collection brands and 29 subcategories in the initial catalogue.
- `/products`: search, category, brand, subcategory, price, availability and sorting controls, with paginated display.
- `/categories`, `/brands`, `/subcategories`: linked discovery pages based on the database catalogue.
- Product detail pages with available options, stock feedback and saved products.
- Auto-advancing product galleries with thumbnails, arrows, swipe and a pause control. Add up to eight extra Unsplash photo URLs in the admin editor. Single-photo products use a labelled close-up crop as the second view; it is not a separate product angle. Reduced-motion preferences disable automatic playback.
- Persistent browser bag, favourites and locale; English/Arabic storefront labels.
- Quick-cart drawer with current-price/stock checks, account popover, keyboard search suggestions and category menus that contain their own subcategories.
- Account overview, searchable order history/progress, editable name, a private address book with a default address, and password changes that invalidate old sessions.
- Checkout fills saved addresses and lets customers edit shipping details for the current order. Brand and subcategory directories include collection imagery.
- Account history and admin management of products, catalogue classification, featured products, stock and order status.

Starter catalogue data is illustrative, editable content, not proof of actual inventory, authorized brands or fulfilment arrangements. Replace it with your real product information before accepting commercial orders. No fabricated customer reviews or ratings are shown.

## Registration and OTP

Registration sends a six-digit code through your SMTP provider. No account session exists before successful verification. Pending verification records are stored in MongoDB; codes use HMAC hashes, not plaintext. Codes expire after 10 minutes, allow five attempts, can be resent after 60 seconds, and are single-use. Pending records are automatically cleaned up by a TTL index.

The SMTP settings are `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `MAIL_FROM`. Without them registration correctly reports that email delivery is unavailable. There is no development bypass in the public authentication API.

See [the OTP implementation guide](docs/AUTHENTICATION.md) for every stored field, delivery behavior and configuration steps.

## Checkout modes

`CHECKOUT_MODE` is a backend setting; the frontend reads the allowed options from `/api/orders/options`.

| Mode | Behavior |
| --- | --- |
| `cod` | Real cash-on-delivery orders; simulated card results are rejected |
| `portfolio` | Publishable cash/card simulator without a payment account; every order is marked `isTest` |
| `catalog` | Browsing and saved bags enabled, order submission disabled |
| `demo` | Isolated local development only; simulated approved/declined results |

Production startup rejects the isolated `demo` mode but allows the explicitly labelled `portfolio` simulator. This simulator is not connected to Stripe or a bank and never collects card details. See [payment simulation](docs/PAYMENTS.md). Cash orders record payment as pending until delivery. Configure real payments, shipping operations and customer support before any commercial launch.

## Architecture and data integrity

```text
Browser -> Next.js pages and /api/store gateway -> NestJS API -> MongoDB Atlas
                                                  |
                                                  +-> SMTP email provider
```

- Next.js stores JWTs in HttpOnly, SameSite cookies; production cookies require HTTPS. Tokens are not returned to browser JavaScript.
- Gateway mutations require a matching origin. NestJS enforces authorization independently and checks current user roles and email verification.
- Passwords use bcrypt. Startup validates secrets and configuration. `.env` files are ignored by Git and Docker.
- Prices come from the database. Stock reservation and order creation share a MongoDB transaction.
- Checkout UUIDs make retries idempotent. Concurrent requests cannot oversell the same stock.
- Fulfilment follows `confirmed -> processing -> shipped -> delivered`. Cancellation is allowed before shipping and restores stock exactly once.
- Failed local test payments do not reserve stock. Terminal orders cannot be reopened.

MongoDB transactions require Atlas or another replica set. Seeding only inserts missing product slugs and creates a missing admin; it does not reset existing stock, passwords or roles.

## Verification

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd test
```

With the app running, `node scripts/smoke-demo.mjs` checks page routes, catalogue data and access protection without creating accounts, sending email or placing orders.

The test suites use disposable MongoDB replica sets, never your Atlas database. Email delivery is mocked only inside tests. Tests cover catalogue management, authorization, private history, concurrent checkout, replay, cancellation, fulfilment transitions and the complete verification-code lifecycle, including expiry, attempts, resend, failed SMTP and concurrent consumption.

Temporary databases are stored under `backend/.tmp`. On Windows the test helper detects MongoDB under Program Files; elsewhere the test library can download its binary. Set `MONGOMS_SYSTEM_BINARY` to use a specific local executable.

A GitHub Actions workflow runs builds, lint and tests. Browser rendering and real email deliverability must additionally be checked in the target environment.

Frontend interaction tests use Vitest, Testing Library and jsdom. See [account and navigation implementation](docs/ACCOUNT-AND-NAVIGATION.md) for routes, data boundaries and verification details.

## Deployment

- Frontend project root: `frontend`. Build with `npm run build`, start with `npm start`, and set `API_URL=https://your-api-host/api` as a server environment variable.
- Backend project root: `backend`. Build with `npm run build`, start with `npm run start:prod`; a multi-stage Dockerfile is included.
- Backend environment: `NODE_ENV=production`, `HOST=0.0.0.0`, hosting `PORT`, `MONGODB_URI`, unique `JWT_SECRET`, optional separate `OTP_SECRET`, the frontend's HTTPS `FRONTEND_URL`, SMTP credentials and `CHECKOUT_MODE=cod` or `catalog`.
- Use a verified email sender and the provider's domain/DNS instructions. Configure Atlas network access for the backend host. Do not expose the private admin password publicly.
- Configure your reverse proxy so Next.js sees the correct public origin for its origin checks. The deployed storefront and API use separate Vercel projects; see [deployment settings and checks](docs/DEPLOYMENT.md).

Rate limiting is currently in memory per API instance/source IP. Through the frontend gateway, multiple users can share the gateway IP. For larger deployments configure a trusted proxy/client identity strategy and shared rate-limit storage. SMTP delivery monitoring, password recovery, real payment/refund integration, shipping integrations and catalogue uploads are not implemented. Account and administration UI copy is currently English.

## Explain it in an interview

1. Browse categories and brands, combine filters, and open a product option.
2. Save a product, add it to the bag and refresh to show persistence.
3. Register with an inbox you control; show that the user is created only after OTP verification.
4. Explain the stored verification hash, attempt limit, expiry and one-time consumption.
5. Place a COD order in a controlled test environment, track it, and show admin processing/cancellation.
6. Explain the tests for concurrent stock updates and repeated checkout requests.

Suggested CV entry:

**OFFFORM Market — Full-stack e-commerce | Next.js, NestJS, TypeScript, MongoDB Atlas**
- Built a multi-category storefront and administration dashboard with catalogue filtering, product options, saved shopping bags and order tracking.
- Implemented SMTP email verification using expiring, single-use OTP hashes and secure browser sessions.
- Added transactional stock reservation, idempotent checkout and tested order-state transitions with automated integration checks.
