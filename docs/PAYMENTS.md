# Card and cash simulator

Set `CHECKOUT_MODE=portfolio` in `backend/.env` to offer cash on delivery and Visa/Mastercard simulation without any Stripe account, API key, bank connection or charges. This explicit portfolio mode can run on a published site. Every resulting order stores `isTest: true` and is labelled as a demo in checkout, account history and administration.

Choose the card option to view the sample card and select an approved or declined outcome. No editable card-number, expiry or CVC fields exist, so real card details are never requested or stored. The sample number is display-only and is not sent to the backend.

An approved simulated card order has `paymentMethod=demo_card`, `paymentStatus=succeeded` and `status=confirmed`. A declined attempt records `payment_failed` without reducing stock and keeps the shopping bag for retry. Cash simulation is confirmed with payment pending. Successful orders reserve stock transactionally. Retrying the same request ID does not reserve twice, and admin cancellation restores stock once.

`CHECKOUT_MODE=cod` disables simulated card results for real cash-on-delivery operations. `catalog` disables checkout. `demo` is reserved for the isolated local runner. No Stripe payment gateway is integrated: adding real payments later requires a provider integration and server-side payment verification.

Tests cover approved/declined cards, cash, explicit demo labels in stored orders, stock changes and replay protection against an isolated MongoDB replica set.
