# Online Clothes Shop — MERN + eSewa ePay v2

Production-grade e-commerce system: luxury editorial storefront (React 19 +
Tailwind CSS v4 + GSAP), Express/MongoDB API, JWT RBAC auth, Cloudinary media,
eSewa ePay v2 payments (HMAC-SHA256, server-side verification), COD, delivery
lifecycle management, and a full admin analytics portal.

## Build phases (gated — no phase starts without explicit "Proceed")

| #   | Phase                              | Status       |
| --- | ---------------------------------- | ------------ |
| 1   | Architecture & Database Design     | ✅ Delivered  |
| 2   | Backend Core & Auth (JWT + RBAC)   | ✅ Delivered  |
| 3   | Products, eSewa v2 & Delivery APIs | ✅ Delivered  |
| 4   | Storefront UI & GSAP Animations    | ✅ Delivered  |
| 5   | Admin Dashboard & Analytics        | ✅ Delivered  |

This document is the Phase 1 deliverable: folder tree, dependency manifests,
environment templates, and the complete Mongoose schema set — all written to
disk in this repo.

## Folder tree (final structure; later phases fill the marked modules)

```
online_clothes_shop/
├── README.md                  # this file — architecture & phase gates
├── .gitignore
├── client/                    # React 19 + Vite + TypeScript
│   ├── package.json           # Phase 1 ✅
│   ├── .env.example           # Phase 1 ✅
│   ├── index.html             # Phase 4
│   ├── vite.config.ts         # Phase 4 (@vitejs/plugin-react + @tailwindcss/vite)
│   ├── tsconfig.json          # Phase 4
│   └── src/
│       ├── main.tsx           # Phase 4 — providers: Router, QueryClient, Lenis
│       ├── index.css          # Phase 4 — Tailwind v4 @theme design tokens
│       ├── app/               # router.tsx, providers, query-client config
│       ├── assets/
│       ├── components/
│       │   ├── ui/            # Button, Input, Modal, Skeleton, StatusPill… (Radix-free, GSAP-driven)
│       │   ├── layout/        # Header, MegaMenu, Footer, AdminLayout
│       │   ├── product/       # ProductCard, VariantSelector, SizeGuideModal, Gallery
│       │   ├── cart/          # CartDrawer (GSAP slide-over)
│       │   └── forms/         # shared RHF field wrappers
│       ├── features/          # auth, products, cart, checkout (eSewa+COD), orders, admin
│       ├── hooks/             # useGSAP wrappers, useMediaQuery, useReducedMotion
│       ├── lib/               # axios instance + silent-refresh interceptor, cn()
│       ├── pages/             # storefront routes + admin routes (code-split)
│       ├── services/          # typed API clients (products, orders, payments, admin)
│       ├── stores/            # Zustand: cart (persisted), UI, auth session
│       ├── types/             # API DTOs/enums (mirrors server constants)
│       └── utils/             # money formatting (paisa → NPR), dates
└── server/                    # Node ≥20 LTS + Express 5 + Mongoose 9 (ESM)
    ├── package.json           # Phase 1 ✅
    ├── .env.example           # Phase 1 ✅
    └── src/
        ├── server.js          # Phase 2 — boots DB + app
        ├── app.js             # Phase 2 — helmet/cors/cookies/rate-limit/routes/errors
        ├── config/            # env.js (fail-fast Zod env parse), db.js, cloudinary.js
        ├── constants/
        │   └── enums.js       # Phase 1 ✅ — single source of truth for enum values
        ├── controllers/       # thin HTTP layer → services
        ├── middlewares/       # auth (access token), rbac, validate (Zod), upload (Multer), error handler, rate limiters
        ├── models/            # Phase 1 ✅ — User, Product, Order, Coupon, Review, RefreshToken
        │   ├── User.model.js
        │   ├── Product.model.js
        │   ├── Order.model.js
        │   ├── Coupon.model.js
        │   ├── Review.model.js
        │   └── RefreshToken.model.js
        ├── routes/            # auth, users, products, reviews, cart/checkout, payments (eSewa), orders, coupons (admin), admin analytics
        ├── services/          # auth.service, token.service, product.service, inventory.service,
        │                      # order.service, coupon.service, review.service, esewa.service, admin.service
        ├── utils/             # AppError, asyncHandler, slugify, money (paisa⇄NPR), pagination
        └── validators/        # Zod request schemas (auth, product, order, coupon, review)
```

## Backend architecture (enforced in Phases 2–3)

`routes → middlewares (auth/rbac/validate/upload) → controllers → services → models`

- Controllers only translate HTTP ⇄ service calls; **all business rules live in services**
  (stock reservation, eSewa signing/verification, coupon math, order state machine).
- Every async handler is wrapped (`asyncHandler`); every expected failure is an
  `AppError` with an HTTP status. The global error middleware always returns
  `{ success, message, errors }` — stack traces only reach logs when `NODE_ENV=development`.
- All request bodies/query params are validated with **Zod** before reaching controllers.
  The same env values are parsed fail-fast at boot (`config/env.js` throws on missing secrets).

## Money handling — integer paisa (important)

All monetary amounts in MongoDB and in API payloads are **integers in paisa**
(1 NPR = 100 paisa): `price: 149900` means NPR 1,499.00. This eliminates binary
floating-point drift in totals and guarantees the amount sent to eSewa
(formatted as `"1499.00"`) exactly matches the amount verified on callback.
Human-facing `.env` delivery fees stay in NPR and are converted once in config.
The client formats with a single `formatNPR(paisa)` util (Phase 4).

## Catalog & inventory model

- Pricing is product-level (`price`, optional `compareAtPrice`); each **variant**
  (Size × Color) owns a `sku` and its own `stock` count. Globally-unique SKU via
  multikey unique index on `variants.sku`.
- Overselling is impossible: Phase 3 reserves stock with one atomic
  `findOneAndUpdate({ _id, 'variants.sku': sku, 'variants.stock': { $gte: qty } }, { $inc: … })`.
- `totalStock` / `isLowStock` are virtuals; `soldCount` powers "Best Selling";
  `ratingsAverage`/`ratingsCount` are denormalized by the review service.
- Discovery: weighted text index + compound indexes for category/gender/price/facets.

## Order & payment model

- Orders store **snapshots** (item name/image/price, shipping address) so catalog
  edits never rewrite history. Pricing invariant is schema-enforced:
  `totalAmount = subtotal − discountAmount + deliveryFee`, `subtotal = Σ lineTotals`.
- `transactionUuid` is sparse-unique — the eSewa idempotency key. COD orders omit
  the field entirely (never `null`) so they can't collide on the index.
- `stockDeducted` / `stockRestored` flags make stock effects exactly-once across
  duplicate callbacks, retries, and cancellations.
- eSewa flow (implemented Phase 3): initiate → HMAC-SHA256 signature over
  `total_amount,transaction_uuid,product_code` → browser form POST → callback
  signature check **and** Transaction Status Check API (`status === "COMPLETE"`,
  exact amount match) before marking `PAID`. Frontend success claims are never trusted.

## Auth model (implemented Phase 2)

- Access token (15 min) + refresh token (7 days), both `httpOnly`, `Secure` (prod),
  `SameSite=Strict` cookies. Silent refresh via an Axios response interceptor.
- Refresh tokens rotate on every use; only SHA-256 hashes persist
  (`RefreshToken.model.js`) with token-family reuse detection and per-session revocation.
- RBAC roles: `customer | admin | superadmin` enforced by middleware on API routes
  and by React Router guards + server re-checks on every admin endpoint.

## API surface (Phases 2–3, all under `/api/v1`, `{ success, message, data|errors }`)

- **Auth** (`/auth`): `register`, `login`, `refresh`, `logout`, `me` GET/PATCH,
  `change-password`, `me/addresses` CRUD + `/:id/default`.
- **Catalog** (`/products`): public list with faceted filters + text search
  (`category, gender, size, color, minPrice, maxPrice, featured, inStock, search,
  sort=newest|price-asc|price-desc|best-selling|rating, page, limit`), detail by
  slug-or-id with related items, `GET /:identifier/reviews`. Admin (multipart:
  `payload` JSON field + `images` files): create, update (+`removedImages`),
  archive via DELETE, `GET /admin`.
- **Reviews** (`/reviews`): create (delivered-order verified only), edit, delete own.
- **Cart/coupons**: `POST /cart/preview` (server re-pricing; optional `couponCode`,
  `deliveryZone` for the exact fee), `POST /coupons/validate`.
- **Orders** (`/orders`, auth): `POST /` checkout — `{ items:[{productId,sku,quantity}],
  paymentMethod:'ESEWA'|'COD', addressId|shippingAddress, couponCode? }` → eSewa
  returns `{ order, payment:{amount,transaction_uuid,product_code,signed_field_names,
  signature,gatewayUrl} }`; `GET /me`, `GET /:orderIdentifier` (id or orderNumber),
  `POST /:orderIdentifier/cancel`, `GET /:orderIdentifier/payment-status` (reconciles
  a PENDING eSewa payment against the gateway).
- **Payments**: `POST /payments/esewa/callback` + `/failure` (gateway form-POSTs;
  signature + status-API verified, then 302 to `{CLIENT_URL}/checkout/return?…`).
- **Admin** (`/admin`, admin|superadmin): `GET /orders` (status/payment/search/date
  filters), order detail, `PATCH /orders/:id/status` (state machine
  PLACED→CONFIRMED→PACKED→OUT_FOR_DELIVERY→DELIVERED/CANCELLED; dispatch requires
  courier+tracking; COD becomes PAID on delivery), `GET /products/low-stock`,
  full coupon CRUD (DELETE deactivates).
- **Admin analytics/customers/reviews** (`/admin`, Phase 5):
  `GET /admin/dashboard?range=7d|30d|90d|12m` (KPIs, zero-filled revenue/order
  trend, recent orders, low-stock), `GET /admin/customers` (search/blocked filter
  + order aggregates), `GET /admin/customers/:id`,
  `PATCH /admin/customers/:id/block`, `GET /admin/reviews`,
  `PATCH /admin/reviews/:id/visibility`. Plus `GET /products/admin/:id` (fetch
  inactive products for editing).

## Environment setup

```bash
# Server
cp server/.env.example server/.env   # fill MONGO_URI, JWT secrets, Cloudinary, eSewa (UAT defaults provided)
cd server && npm install && npm run dev

# Client (Phase 4)
cp client/.env.example client/.env   # VITE_API_URL only — no secrets on the client
cd client && npm install && npm run dev
```

> The committed eSewa UAT secret in `server/.env.example` is eSewa's public
> sandbox credential for testing only. Production values come from the merchant
> dashboard and must never be committed (see `.gitignore`).

## Dependency policy

Manifests pin **current stable majors verified against the npm registry at
Phase 1 time** (React 19, Vite 8, Tailwind 4, Express 5, Mongoose 9, React
Router 7 per spec, Zod 4, TanStack Query 5). `npm install` resolves the latest
patch within each major. The Vite build code-splits vendor chunks
(react / motion-GSAP+Lenis / router+data) — the entry chunk is ~115 kB and
Recharts only loads on the admin dashboard route. Notable deliberate additions beyond the spec's list:
`axios` (refresh interceptor), `@hookform/resolvers` (RHF ⇄ Zod bridge),
`clsx` + `tailwind-merge` (`cn()`), `react-error-boundary`, `cookie-parser`,
`morgan` (dev request logging), `nodemon`.
