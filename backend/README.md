# OFFFORM API

NestJS on Node.js with MongoDB/Mongoose. See [the root README](../README.md) for setup, the isolated demo, tests and deployment.

## Modules

- `auth`: registration, bcrypt, JWT strategy, customer/admin authorization.
- `products`: public catalogue and admin product management.
- `orders`: checkout transactions, idempotency, ownership-filtered history and fulfilment transitions.
- `common`: identifier validation and database error responses.
- `config`: environment validation.

## Routes

All endpoints begin with `/api`. Interactive documentation is available at `/api/docs`.

| Method | Route | Access |
| --- | --- | --- |
| POST | /auth/register, /auth/verify-email, /auth/resend-code, /auth/login | Public, rate limited |
| GET | /auth/me | Signed in |
| GET, PATCH | /account | Current account only |
| POST | /account/password | Current password required, invalidates old sessions |
| POST | /account/addresses | Current account only, maximum 10 |
| PATCH, DELETE | /account/addresses/:id | Address owner only |
| POST | /account/addresses/:id/default | Address owner only |
| GET | /products, /products/:slug | Public |
| GET | /products/catalog/taxonomy, /orders/options | Public |
| POST | /orders/checkout | Signed in |
| GET | /orders/mine | Current customer only |
| GET, POST | /admin/products | Admin |
| PATCH, DELETE | /admin/products/:id | Admin |
| GET | /admin/orders | Admin |
| PATCH | /admin/orders/:id/status | Admin |

Checkout requires a UUID `requestId`, unique product/size lines, a complete shipping address and an allowed payment method. `CHECKOUT_MODE=cod` accepts cash on delivery; `catalog` disables ordering. Simulated payments are limited to development demo mode. The API calculates amounts independently of the client.

Registration requires SMTP verification before creating an account or session. See [the OTP guide](../docs/AUTHENTICATION.md) for storage, expiry and configuration.

`npm run test:e2e` compiles the app and runs HTTP tests against a disposable MongoDB replica set. Neither the tests nor the local demo use your persistent development database.
