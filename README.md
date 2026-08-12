# StoreForge

StoreForge is a mini Shopify-style e-commerce platform: a React **frontend** (admin dashboard + live storefront) backed by a **Bun + SQLite** REST API.

- `index.html`, `styles.css`, `src/` — React SPA (admin panel + customer-facing storefront)
- `backend/` — Bun + TypeScript + SQLite API server (serves both the API and the frontend)
- `BACKEND_SPEC.md`, `STORAGE.md`, `SPEC.md` — design specs
- `docs/` — Bun reference docs (server, routing, SQL/SQLite)

## Quick start

```sh
cd backend
bun install
bun run dev          # http://localhost:3000
```

The server serves the existing React frontend at `/` and the API under `/api`. On first boot it creates `backend/data/storeforge.db` and seeds a demo merchant, store, 10 products, 4 carriers, 6 orders, and tracking timelines.

Demo account (also reachable via the "Sign in" link, which auto-logs in):

```
email:    demo@storeforge.app
password: storeforge
```

Other scripts:

```sh
bun run start        # production-style start (no hot reload)
bun run seed         # seed demo data if merchants table is empty
bun run db:reset     # delete the database and reseed from scratch
bun run typecheck    # tsc --noEmit
```

## Backend architecture

```
backend/
  src/
    server.ts        # entrypoint
    app.ts           # assembles Bun.serve (routes + static fallback + error handler)
    config.ts        # env-driven configuration
    db/
      schema.ts      # SQLite DDL
      index.ts       # connection, pragmas, migration, seeding
      seed.ts        # demo merchant / store / products / carriers / orders
      reset.ts       # drop + reseed
    modules/         # business logic + data access, one dir per domain
      auth/ stores/ products/ orders/ carriers/ tracking/
    routes/          # HTTP layer
      health/ auth/ stores/ products/ orders/ carriers/ tracking/
      legacy.ts      # adapter for the current frontend data contract
      nanobanana.ts  # image-generation proxy (placeholder when unconfigured)
      static.ts      # serves index.html, styles.css, src/**
    lib/
      auth.ts        # session tokens + HttpOnly cookies
      context.ts     # session -> store scoping
      http.ts        # response envelope + error mapping
      errors.ts validation.ts utils.ts constants.ts defaults.ts
```

### Key decisions

- **Runtime:** [Bun](https://bun.com) `Bun.serve` with a declarative `routes` map (see `docs/bun.server.md`, `docs/bun.routing.md`).
- **Persistence:** SQLite through Bun's unified `Bun.SQL` tagged-template API (see `docs/bun.sql.md`). WAL mode, foreign keys on, parameterized queries everywhere.
- **Sessions:** random-token sessions stored in SQLite, delivered as an `HttpOnly; SameSite=Lax` cookie (`sf_session`).
- **Response envelope:** `{ success, data, message }` / `{ success, error: { code, message } }` (see `BACKEND_SPEC.md` §6.2).
- **Two API surfaces:**
  1. **v1 REST** (`/api/v1/*`) — resource-oriented CRUD for auth, stores, products, orders, carriers, and tracking, following `BACKEND_SPEC.md`.
  2. **Legacy adapter** (`/api/data/*`, `/api/auth/*`) — the document-replace sync contract the current React frontend already calls (`STORAGE.md`, `src/store-data.js`). It maps onto the same tables, so both surfaces stay in sync.
- **Auth model:** merchants register/login for their own store. Store-scoped routes resolve the store from the session (or from `?storeSlug=` for public storefront reads).
- **Demo-first:** orders can be placed without payment, tracking progresses via `POST /api/v1/orders/:id/tracking/simulate`, and ETA is computed as `max(0, carrier.etaMinutes - elapsed)`.
- **Plug-and-play payments:** a gateway abstraction (`modules/payments/`) ships with two defaults — `mock` (no credentials, auto-confirms) and `daraja` (Safaricom M-PESA). Merchants enable a gateway and plug in credentials via the admin API; no code changes needed to add the next gateway (see *Payments* below).
- **Prototype-friendly:** everything is string-ID based, dates are ISO strings, and the frontend keeps its local-first behavior (falls back to `localStorage` when the API is unreachable). The modular `modules/` / `routes/` split is designed to survive the rewrite toward MVP (payments, real carriers, analytics).

## API overview

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/health` | service + DB status |
| `POST` | `/api/v1/auth/register` | create merchant + default store |
| `POST` | `/api/v1/auth/login` | sign in (sets session cookie) |
| `POST` | `/api/v1/auth/logout` | clear session |
| `GET` | `/api/v1/auth/me` | current merchant |
| `GET/PATCH` | `/api/v1/stores/me` | store profile + config/theme |
| `GET/POST` | `/api/v1/products` | list (filter by `category`, `search`, `featured`, `status`) / create |
| `GET/PATCH/DELETE` | `/api/v1/products/:id` | product detail / update / delete |
| `GET/POST` | `/api/v1/orders` | list (filter by `status`) / checkout |
| `GET` | `/api/v1/orders/:id` | order detail with items + tracking |
| `PATCH` | `/api/v1/orders/:id/status` | advance status through the lifecycle |
| `POST` | `/api/v1/orders/:id/assign-carrier` | assign a courier |
| `GET/POST` | `/api/v1/orders/:id/tracking` | live ETA / progress / events |
| `POST` | `/api/v1/orders/:id/tracking/simulate` | advance demo tracking one step |
| `GET/POST` | `/api/v1/carriers` | list / create carriers |
| `PATCH/DELETE` | `/api/v1/carriers/:id` | update / remove carrier |
| `GET` | `/api/v1/payments/gateways` | list gateways (descriptor, enabled, configured, masked config) |
| `GET/PUT` | `/api/v1/payments/gateways/:key` | read / save gateway credentials (secrets masked) |
| `POST` | `/api/v1/orders/:id/pay` | initiate payment via a gateway (`{ gateway, phone }`) |
| `GET` | `/api/v1/orders/:id/payments` | payment history for an order |
| `POST` | `/api/v1/orders/:id/payments/simulate-callback` | demo tool: confirm the latest pending payment |
| `POST` | `/api/v1/payments/gateways/daraja/callback` | M-PESA STK Push callback webhook (public) |
| `POST` | `/api/v1/payments/gateways/daraja/c2b/confirmation` | M-PESA C2B confirmation webhook (public) |
| `POST` | `/api/v1/payments/gateways/daraja/c2b/validation` | M-PESA C2B validation webhook (public) |
| `POST` | `/api/v1/payments/gateways/daraja/balance` | initiate an account balance enquiry |
| `GET` | `/api/auth/user` | current session user (frontend contract) |
| `GET` | `/api/auth/login` | auto-login demo account and redirect to `/` |
| `GET/POST` | `/api/data/storeforge-{config,theme,products,orders,customers}` | legacy sync endpoints used by the frontend |
| `GET` | `/api/nanobanana/image/:w/:h?prompt=` | image-generation proxy (placeholder SVG unless configured) |

## Configuration

Environment variables (see `backend/.env.example`):

| Variable | Default | Notes |
| --- | --- | --- |
| `PORT` / `BUN_PORT` / `NODE_PORT` | `3000` | HTTP port |
| `HOSTNAME` | `0.0.0.0` | bind address |
| `APP_BASE_URL` | `http://localhost:3000` | public base URL used to build M-PESA callback URLs |
| `STOREFORGE_DATA_DIR` | `backend/data` | SQLite file location |
| `STOREFORGE_DB` | `sqlite://<data_dir>/storeforge.db` | full DB URL override |
| `STOREFORGE_PUBLIC_DIR` | repo root | where `index.html`, `styles.css`, `src/` live |
| `NANOBANANA_API_URL` / `NANOBANANA_API_KEY` | — | enables real AI image proxying |
| `DEMO_MERCHANT_EMAIL` / `DEMO_MERCHANT_PASSWORD` | `demo@storeforge.app` / `storeforge` | seeded demo account |
| `NODE_ENV` | — | `production` adds `Secure` to session cookies |

## Payments (plug-and-play gateways)

Payments live behind a small gateway interface in `backend/src/modules/payments/`:

```
modules/payments/
  gateway.ts   # PaymentGateway interface, GatewayDescriptor, registry
  daraja.ts    # M-PESA via Safaricom Daraja (OAuth, STK Push, C2B, Account Balance, webhooks)
  mock.ts      # Demo gateway — no credentials, auto-confirms
  settings.ts  # per-store gateway credentials + enable/disable (secrets masked on reads)
  payments.ts  # payment records, order payment orchestration, callback handling
```

- **Enabled by default:** `mock` (auto-confirms, for demos) and `daraja` (M-PESA) are pre-registered on every store. Set the store's `defaultPaymentGateway` via `PATCH /api/v1/stores/me`.
- **Plug in M-PESA:** `PUT /api/v1/payments/gateways/daraja` with `{ enabled: true, config: { environment: "sandbox"|"production", consumerKey, consumerSecret, passkey, shortcode, initiatorName?, securityCredential?, callbackUrl? } }`. Secrets are returned masked (`••••••••`); sending the mask back keeps the stored value. The gateway is only usable once `configured: true`.
- **Charging:** `POST /api/v1/orders/:id/pay` with `{ gateway: "daraja", phone: "2547..." }` runs a Lipa na M-PESA (STK Push). The order starts `paymentStatus: pending`; Safaricom's callback webhook flips it to `paid` with the M-PESA receipt. `mock` pays instantly.
- **Local/dev testing:** no public callback URL is required — use `POST /api/v1/orders/:id/payments/simulate-callback` to confirm the latest pending payment, or POST a hand-crafted Daraja payload to `/api/v1/payments/gateways/daraja/callback`.
- **Constraints:** M-PESA is KES-only (the gateway rejects other currencies) and uses whole-KES integer amounts. Amounts are always computed server-side from the order.
- **Adding a gateway:** implement `PaymentGateway` in `modules/payments/`, call `registerGateway(...)` in `modules/payments/index.ts`, and it automatically appears in `GET /api/v1/payments/gateways` with its credential form.

## Frontend — backend integration

`src/store-data.js` already targets the backend contract:

- `GET /api/auth/user` — auto/user detection
- `GET/POST /api/data/storeforge-*` — config, theme, products, orders, customers
- `/api/nanobanana/image/*` — generated product/hero imagery

The app is local-first: it reads `localStorage` immediately, hydrates from the API when a session exists, and pushes on explicit saves (`syncToBackend`). If the API returns nothing (guest mode), everything still works from `localStorage`.
