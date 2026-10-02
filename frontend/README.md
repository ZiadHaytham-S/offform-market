# OFFFORM storefront

Next.js App Router with TypeScript and React. See [the root README](../README.md) for setup and deployment.

## Pages

- `/`: multi-category homepage with featured products and collection sections.
- `/products`: search, filters, sorting, saved products and pagination.
- `/categories`, `/brands`, `/subcategories`: catalogue directories.
- `/products/[slug]`: product details, sizes and stock availability.
- `/login`: registration, email OTP verification, resend and sign-in.
- `/checkout`: editable bag, address and backend-controlled payment options.
- `/account`: overview, order history/details, profile, saved addresses, password security, favourites and sign-out.
- `/admin`: catalogue and order administration.

The `/api/store/[...path]` route is an allowlisted gateway to NestJS. It stores the access token in an HttpOnly cookie and rejects cross-origin mutations. Business rules and authorization remain in NestJS.

`components/store-provider.tsx` synchronizes browser storage through a React external store. Only the bag, favourites and locale are stored there, never an authentication token. Checkout always uses current backend prices and stock.

Use `npm run dev`, `npm run lint` and `npm run build` in this directory. Set server-only `API_URL` if the backend is not at `http://localhost:3001/api`.

`npm test` runs interaction checks for the header, quick cart, account forms and saved-address checkout in jsdom. Brand cards use images from the active catalogue. Category navigation nests subcategories under each parent; the header includes a contextual account panel and keyboard search suggestions.
