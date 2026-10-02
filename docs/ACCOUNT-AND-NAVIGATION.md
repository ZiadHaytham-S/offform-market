# Account and navigation implementation plan

1. Implemented account API: owner-scoped profile and address CRUD, default address, current-password verification and session invalidation after password changes.
2. Implemented header: grouped category navigation, contextual account popover, keyboard-accessible product suggestions and native modal quick-cart drawer with current stock/prices.
3. Implemented account UI: overview, searchable/filterable order history and expandable progress/details, profile, address book, security and saved products.
4. Implemented checkout: select the default or another saved address, edit shipping details for the current order, and retain existing payment simulation.
5. Added brand imagery: each brand and subcategory directory card uses an active product image; homepage brand tiles include collection imagery. These represent the store's illustrative collections, not third-party brand logos.
6. Added verification: isolated API tests for ownership, input validation, concurrent address limits, default-address consistency, password rotation and taxonomy images. UI tests exercise account menus, grouped categories, keyboard suggestions, cart controls, dashboard overview, address creation, password confirmation and saved-address checkout.

Email stays read-only: changing it requires a separate verification flow. Saved addresses belong to the authenticated user and are stored in MongoDB. Existing order shipping addresses remain snapshots and are not changed by address-book edits. Favorites and the shopping bag retain their existing browser-local persistence.

## API routes

All require a valid bearer session. User IDs are taken only from the authenticated session.

| Method | Route | Behavior |
| --- | --- | --- |
| GET / PATCH | `/api/account` | Read safe account data / update display name |
| POST | `/api/account/password` | Verify current password, hash replacement, invalidate all old JWT sessions |
| POST | `/api/account/addresses` | Add address, up to 10 per user |
| PATCH / DELETE | `/api/account/addresses/:id` | Update / remove an owned address |
| POST | `/api/account/addresses/:id/default` | Select an owned default address |

Address writes use transactions so concurrent additions cannot exceed the cap and default-address pointers remain valid. Password updates use a conditional write and increment a token version checked on every authenticated request. Existing accounts and sessions start with version zero for compatibility. The frontend gateway clears its cookie after a password change.

## Verification commands

`npm test` runs backend and frontend tests. `npm run lint` checks both applications. `npm run build` builds both applications. UI tests run in jsdom with mocked API responses, not a real browser. Final visual/mobile rendering should be checked in a connected browser; no connected browser surface was available during this implementation.
