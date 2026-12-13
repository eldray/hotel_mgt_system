# StayMaster PMS

Multi-tenant Hotel/Guesthouse/Lodge Management System. This repo currently
implements **Phase 1: Foundation** — auth, RBAC, multi-tenancy, property
setup, settings, and audit logging. See `staymaster-architecture.md` for the
full stack rationale and schema design.

## Prerequisites

- Node.js 20+
- Docker (for Postgres + Redis) — or your own local instances
- Network access to `binaries.prisma.sh` for `prisma generate` (see note below)

## Setup

```bash
cp .env.example .env        # edit secrets/credentials
docker compose up -d postgres redis

cd apps/api
npm install
npx prisma generate
npx prisma migrate dev --name init
psql "$DATABASE_URL" -f prisma/rls.sql   # apply Row-Level Security policies
npm run prisma:seed

npm run start:dev           # API on http://localhost:4000/api/v1
```

Frontend (once scaffolded in Phase 1 continuation):

```bash
cd apps/web
npm install
npm run dev                 # http://localhost:5173
```

## Default seeded accounts (development only)

| Role | Email | Password |
|---|---|---|
| Super Admin | `admin@staymaster.local` | `ChangeMe123!` |
| Demo Hotel Owner | `owner@demolodge.local` | `ChangeMe123!` |

**Change these before any non-local deployment.** Override via
`SEED_SUPER_ADMIN_EMAIL` / `SEED_SUPER_ADMIN_PASSWORD` env vars.

## Known environment note: `prisma generate`

`prisma generate` downloads its query-engine binary from
`binaries.prisma.sh`. If you're running this inside a network-restricted
sandbox, add that domain to the allowlist, or run `prisma generate` on a
machine with normal internet access and commit/deploy the generated
`node_modules/.prisma/client` alongside the build. Until generate succeeds,
TypeScript will report two harmless errors (`PropertyType` / `SubscriptionPlan`
not exported from `@prisma/client`) — these resolve automatically once the
client is generated from `schema.prisma`; they are not code bugs.

## Multi-tenancy / RBAC model

See `staymaster-architecture.md` for the full explanation. In short:

- `Tenant` = a hotel company/group. `Property` = one physical hotel under it.
- Every property-scoped API route is nested as `/properties/:propertyId/...`.
  `PermissionsGuard` resolves the caller's role for that `:propertyId` and
  checks it against the required `@RequirePermission('module.action')`.
- Postgres Row-Level Security (`prisma/rls.sql`) is a second, DB-level layer
  of tenant isolation — apply it after every migration that adds a new
  tenant-owned table.

## What's next (Phase 2)

Room types, Rooms, Guests, Reservations, Availability, Check-in/Check-out,
Folios — extending this schema and RBAC pattern rather than replacing it.

**Status: implemented.** See below.

## Phase 2: Hotel Operations

New backend modules (all under `/api/v1/properties/:propertyId/...` unless noted):

- `room-types` — CRUD for unlimited custom room types (section 6)
- `rooms` — CRUD, `GET /rooms/map` (visual room map, section 8), `PUT /rooms/:id/status`
  with enforced manual transition rules (section 7) — OCCUPIED/RESERVED are
  system-managed only, set exclusively by the reservation/check-in flow
- `guests` — search + create; records are Tenant-scoped, not Property-scoped,
  so guest history is visible across a hotel group's branches (section 53)
- `reservations` — create (with double-booking prevention via `AvailabilityService`),
  `GET /reservations/availability`, `POST /reservations/:id/check-in`
- `stays/:stayId/folio` — folio view, add charges, record payments,
  `POST /stays/:stayId/check-out`

Frontend: a Room Map page (`/rooms`) showing live room status, type, and
current guest, styled as status cards (not color-only, per section 8).

### Business rules implemented (section 73/74)

- Check-out must be after check-in (`400` if not).
- Double-booking prevention: `AvailabilityService` provides the initial
  availability check; reservation creation then takes a transaction-scoped
  PostgreSQL advisory lock per property/room type and rechecks total inventory
  and assigned-room conflicts before inserting. Unassigned bookings also
  consume room-type capacity.
- Check-in requires a room in `AVAILABLE` status and matching the
  reservation's room type. Conditional updates prevent two concurrent
  check-ins from claiming the same reservation or room.
- Room status has an enforced transition table for staff-driven changes —
  `OCCUPIED`/`RESERVED` can only be set by the system (check-in flow), never
  via the manual status-update endpoint.
- Check-in and check-out both run inside a DB transaction (reservation +
  room + stay + folio update together, or none of them do).

### Known limitation (documented, not hidden)

Reservation creation now serializes inventory checks with a
transaction-scoped PostgreSQL advisory lock and repeats the capacity check
inside the transaction. This protects writes that go through
`ReservationsService.create()`; it is not a database exclusion constraint,
so any other writer that bypasses this service/lock could still create an
overlap. A future database-level guarantee should add a Postgres
`EXCLUDE` constraint (daterange + `btree_gist`) for room-assigned
reservations and/or a dedicated inventory allocation ledger.

### Verification performed

- `apps/api`: `npm install`, `tsc --noEmit` — clean except the `prisma
  generate`-related errors described above; every other type error found
  (implicit-`any` params, a stray untyped map callback) was fixed, not
  suppressed.
- `apps/web`: `npm install`, `tsc -b`, `vite build` — all succeed and
  produce a working production bundle including the new Room Map page.
- Prisma schema relations (Tenant/Property/RoomType/Room/Guest/Reservation/
  Stay/Folio/FolioItem/Payment) were manually cross-checked field-by-field
  for bidirectional consistency, since `prisma validate` also requires the
  blocked engine binary and could not be run here.
- **Not yet run** (as of Phase 2): an actual migration against a live
  Postgres instance, or an end-to-end HTTP request through the running
  API. **This gap was closed in Phase 3 — see below.**

## Phase 3: Financial (Billing, Invoicing, Cashier Shifts, Expenses)

New backend modules:

- `billing` — `InvoicingService.createInvoiceFromFolio()`: generates a
  sequential, per-property invoice number (`{propertyCode}-INV-000123`)
  and a line-item snapshot from the folio at check-out time (so a later
  folio correction never silently rewrites an already-issued invoice).
  `invoices` controller: list, get, void (with mandatory reason, never
  deletes the row).
- `cashier-shifts` — open/close with real reconciliation: expected cash =
  opening balance + CASH-method payments taken during the shift; a
  nonzero variance requires a reason to close (section 28-29). Shift
  opening is serialized to prevent duplicate open shifts for one cashier;
  closing is limited to the owning cashier or a user with
  `cashier_shift.manage`, and is serialized against incoming payments.
- `expenses` — create + approve/reject workflow (section 30).
- `reports` — revenue-by-day, payment-method breakdown, and expense
  summary (section 46), driven off real Invoice/Payment/Expense rows
  rather than re-deriving totals ad hoc.
- `Payment` (from Phase 2) now carries a sequential `receiptNumber` and an
  optional link to the `CashierShift` it was taken during.

### A real bug this validation pass caught and fixed

Every feature module across all three phases injected `PrismaService` via
constructor, but **nothing actually provided it to them** — `AppModule`
declared `PrismaService` as its own provider, which in NestJS is *not*
automatically visible to imported feature modules. This would have thrown
`Nest can't resolve dependencies of ...` and crashed on boot in any real
environment. It was invisible to `tsc --noEmit` (a runtime DI issue, not a
type error) and was only caught by actually booting the Nest DI graph
(see Verification below). Fixed with a proper `@Global()` `PrismaModule`
(`src/config/prisma.module.ts`), imported once in `AppModule`.

A second real bug: `AuditInterceptor` only guarded against a *rejected
promise* from `auditLog.create(...)` via `.catch()` — a *synchronous*
throw (e.g. the property itself being unavailable) would escape uncaught
and crash the very request the interceptor exists to just observe,
contradicting its own stated guarantee. Fixed by wrapping the call in a
real `try/catch`.

### Verification performed (Phase 3 — closes the Phase 2 gap above)

`prisma generate`/`migrate`/`validate` remain blocked in this sandbox
(no route to `binaries.prisma.sh`) — but rather than stop at type-checking,
this pass added four more layers of *actual execution*, in increasing
order of how much of the real stack they exercise:

1. **Real Postgres, real DDL.** Installed Postgres 16 locally and executed
   DDL hand-derived from `schema.prisma` — every table/enum/FK/index
   creates without error. See `prisma/sandbox-validation/`.
2. **Real RLS enforcement, empirically.** Loaded two tenants' data, queried
   as a genuine non-superuser role with `SET app.current_property_id`/
   `app.current_tenant_id`, and confirmed cross-tenant rows are actually
   invisible in both directions — and that *no* context set returns zero
   rows rather than everything (fails safe).
3. **Real unit tests (39) against the actual production code** — not
   reimplemented logic: room-status transitions, folio balance math
   (including a floating-point rounding case), cashier-shift variance
   reconciliation, availability boundary conditions, and sequential
   per-property invoice numbering. Run with `npm test`.
4. **Real HTTP requests through the real Nest app** (`test/http.e2e.spec.ts`,
   using `@nestjs/testing` + `supertest`, with only `PrismaService` swapped
   for an in-memory fake): unauthenticated → 401, malformed login body →
   400 (global `ValidationPipe` actually runs), wrong password → 401,
   correct login → real signed JWT + refresh token in an `httpOnly` cookie
   (never in the JSON body), missing-permission → 403, granted-permission
   → 200, garbage token → 401, and an internal error is never leaked to
   the client verbatim. This is what caught both bugs described above —
   DI resolution and HTTP-level behavior are not something `tsc` can check.

`npm test` runs all 46 tests (7 suites). A Jest-only mock for
`@prisma/client`'s enums (`__mocks__/@prisma/client.ts`) exists solely to
let these tests run without the blocked engine binary — irrelevant once
`prisma generate` succeeds in a real environment; delete it then if you
prefer relying on the real generated types in tests too.

**Still not done**: an actual `prisma migrate dev` run, and a live
end-to-end request against a *real* running Postgres + Prisma client
(items 1-2 above prove the schema/RLS *design* works in Postgres directly;
item 4 proves the *application* behaves correctly against a stand-in DB —
the one thing not yet proven is the real generated Prisma Client's query
translation itself, which needs network access this sandbox doesn't have).
Do this before a real deployment:
```
docker compose up -d postgres redis
cd apps/api && npm install && npx prisma generate
npx prisma migrate dev --name init
psql "$DATABASE_URL" -f prisma/rls.sql
npm run prisma:seed
npm run start:dev
```

## Phase 4: Operations (Housekeeping, Maintenance, Inventory, Purchasing)

New backend modules:

- `housekeeping` — task lifecycle (`PENDING → IN_PROGRESS → COMPLETED →
  VERIFIED`) that drives *real* room-status transitions through the same
  `assertValidManualTransition` rules from Phase 2: starting a task moves
  `DIRTY → CLEANING`, completing moves `CLEANING → CLEAN`, a supervisor
  verifying moves `CLEAN → INSPECTED`. `INSPECTED → AVAILABLE` is a
  deliberate separate step (the plain room-status endpoint) rather than
  automatic, so a room only becomes bookable when a person consciously
  releases it.
- `maintenance` — ticket workflow (`OPEN → ASSIGNED → IN_PROGRESS →
  WAITING_FOR_PARTS/COMPLETED → CLOSED`) with an optional `blockRoom` flag
  on creation: if the room is in a state where `MAINTENANCE` is a valid
  transition (e.g. `AVAILABLE`), it's blocked immediately; if the room is
  `OCCUPIED`/`RESERVED`, the block is silently skipped (a guest may still
  be in the room) but the ticket is still created — reporting an issue
  must never fail just because the room can't be taken offline yet.
- `suppliers` — simple CRUD (section 34).
- `inventory` — stock ledger. Every change is an append-only
  `StockMovement` row; `InventoryItem.currentStock` is a cached running
  total kept in sync in the same transaction. `computeStockDelta` is a
  pure, directly-tested function: only `STOCK_IN` increases stock —
  `STOCK_OUT`/`DAMAGED`/`EXPIRED`/`TRANSFER`/`ADJUSTMENT` all decrease it.
  **Known modeling simplification**: `quantity` in the API is always a
  positive magnitude (direction comes from `type`), so there's no way to
  record an *upward* adjustment (e.g. a stock count finding more than
  expected) except via `STOCK_IN` with an explanatory note — a real
  "found extra stock" adjustment type would need a signed-quantity
  redesign, deliberately not done here to avoid a class of sign-confusion
  bugs. A movement that would take stock negative is rejected outright.
- `purchasing` — PO lifecycle (`DRAFT → SUBMITTED → APPROVED → RECEIVED`,
  cancellable up to `APPROVED`). Stock is **only** incremented on receipt
  (`GoodsReceipt`), never on approval — matching the real-world fact that
  you don't have the goods until they arrive. One receipt per PO in this
  pass; partial/multi-shipment receiving is a real hotel need not covered
  yet.

### Verification performed

Same layered approach as Phase 3:

1. **Real Postgres, full schema.** Re-ran the (now Phase 1-4) hand-derived
   DDL against a fresh Postgres 16 database — all 31 tables and 22 enums
   create cleanly. Re-applied all 24 RLS policies (16 from Phases 1-3 + 8
   new).
2. **22 new real unit tests against the actual production code** (68
   total across the whole project now):
   - `computeStockDelta` + `InventoryService.recordMovement`: direction
     logic, negative-stock rejection, cross-property rejection.
   - `assertValidPoTransition` + `PurchasingService.receive`: the full
     status flow, terminal-state rejection, and — critically — that
     receiving a PO actually increments the right inventory items by the
     right amounts (asserted against real update-call arguments, not
     re-derived math).
   - `HousekeepingService`: each lifecycle step's real effect on room
     status, including the case where the room is unexpectedly already in
     a different state (must not force an invalid transition).
   - `MaintenanceService.create`: the `blockRoom` skip-if-occupied
     behavior specifically, since that's the one place this phase
     deliberately swallows an error rather than propagating it.
3. **DI boot test re-run** — confirms all 5 new modules (and their new
   cross-module import, `PurchasingModule → InventoryModule`, for the
   shared `computeStockDelta`) resolve cleanly with the rest of the app.

No new real type errors or DI bugs surfaced in this phase (the fixes from
Phase 3 — `PrismaModule`, `AuditInterceptor`'s try/catch — are what made
that possible: this phase's modules follow the same now-corrected
pattern). `npm test` runs all 11 suites / 68 tests.

## Phase 5: Hospitality (Restaurant/Bar POS, Laundry, Other Services)

New backend modules:

- `pos` — shared mechanics for Restaurant and Bar (differentiated by a
  `department` field, not separate modules): menu items, tables, and an
  order lifecycle (`OPEN → SENT_TO_KITCHEN → PREPARING → READY → SERVED →
  BILLED`, cancellable only before the kitchen finishes preparing).
  `unitPrice` is snapshotted onto each order line at creation time, so a
  later menu price change never retroactively alters an open order.
- `laundry` — status modeled as a graph, not a line: `RECEIVED →
  WASHING/READY`, `WASHING → DRYING/IRONING/READY`, etc., since a
  dry-clean item skips wash/dry steps a wash item needs.
- `services` — a configurable catalog for extras (airport pickup, spa,
  gym) with no dedicated permission module of its own; reuses
  `reservations.view/create` for browsing/ordering and `settings.manage`
  for catalog administration, since these are the closest fit among
  existing permission codes rather than inventing a new module for one
  small catalog. Documented here rather than left implicit.
- **The one piece all three depend on**: `FoliosService.chargeActiveStayByRoom()`
  (added to the existing Folios module, not a new one) — looks up
  whoever is actually checked into a room right now (an open `Stay` with
  no `actualDeparture`) and posts a real `SERVICE` line item to their
  open folio. This is the actual implementation of "charge to room"
  (section 22), not a separate ledger — a bug here would silently break
  room-charging for the whole phase, so it has its own dedicated test
  suite (see below) independent of POS/Laundry/Services.
- **Known scope decision**: CASH/CARD/MOBILE_MONEY settlement for a
  walk-in restaurant/bar customer (no room, no folio) is recorded as a
  field on the order itself, not routed through the central `Payment`
  ledger — `Payment.folioId` is required, and a walk-in customer has no
  folio. A fuller implementation might introduce a folio-less "Sale"
  concept to unify both cases; not done here to avoid widening the
  billing model for a case outside this pass's focus (room-charging).

### A real bug caught by review, not by tooling

While writing `PosService`, I initially wrote `tx.posOrder.create(...)`
— but Prisma's client-property casing for a model named `POSTable`/
`POSOrder` is `pOSTable`/`pOSOrder` (only the model name's first letter
lowercases; an all-caps prefix like `POS` doesn't become `pos`). This
typo would have compiled fine under this sandbox's `any`-typed transaction
callbacks (see the Phase 3 note on `tx: any`) and only failed at runtime
against a real database — exactly the kind of error `tsc` would normally
catch once `prisma generate` succeeds, but doesn't catch here. Found by
grep-checking every Prisma accessor in the file against the schema, not
by running it.

### Verification performed

1. **Real Postgres, full schema.** Re-ran the hand-derived DDL (all 5
   phases now) against a fresh Postgres 16 database — 38 tables, 28
   enums, all clean. Re-applied all 32 RLS policies (24 prior + 8 new).
2. **RLS re-verified empirically on a new table type**, not just assumed
   to extend from Phase 1's proof: inserted two tenants' restaurant menu
   items with deliberately similar names, queried as a real non-superuser
   role scoped to each property in turn, confirmed each only ever sees
   its own tenant's menu.
3. **20 new real unit tests** (88 total now, 13 suites): POS kitchen-flow
   transitions, order-total rounding, and — critically — that settling via
   `ROOM_CHARGE` calls `chargeActiveStayByRoom` with the exact right
   amount and department while `CASH` never does; laundry's transition
   graph and its own delivery-charge integration; and 4 new tests
   directly against `chargeActiveStayByRoom` itself (posts correctly,
   rejects no-active-guest, rejects a closed folio, rejects a
   cross-property room) since everything else in this phase depends on it.
4. **DI boot test re-run** — all 3 new modules resolve cleanly, including
   their shared import of `FoliosModule` (now exporting `FoliosService`
   for the first time).

`npm test` runs all 13 suites / 88 tests.

## Phase 6: Advanced (Corporate, Travel Agents, Groups, Events, Feedback/Complaints, Notifications, Night Audit, Advanced Reports)

New backend modules:

- `corporate-accounts`, `travel-agents`, `group-bookings`, `events` — CRUD,
  genuinely linked into reservations (not disconnected tables):
  `CreateReservationDto` now accepts optional `corporateAccountId` /
  `travelAgentId` / `groupBookingId`, persisted on creation. Travel agent
  commission math (`computeCommission`/`computeNights`) is extracted into
  a small pure, directly-tested service rather than left inline in a
  controller.
- `guest-relations` — Feedback (simple) and Complaints, the latter with a
  real status graph (`OPEN → ASSIGNED → INVESTIGATING → RESOLVED →
  CLOSED`, with `OPEN → CLOSED` allowed directly for invalid/duplicate
  complaints and `RESOLVED → INVESTIGATING` allowed if the guest is
  unsatisfied). Marking `RESOLVED` requires a resolution note.
- `notifications` — a provider-agnostic in-app record only (section 44
  explicitly says not to hard-code an email/SMS/WhatsApp provider, and
  none was named, so this stays a DB table a future dispatch worker could
  read and fan out from). **Actually wired in, not a disconnected
  module**: every confirmed reservation now fires a real
  `BOOKING_CONFIRMATION` notification via `ReservationsService.create()`
  — proven by a test asserting the notification's message contains the
  *actual* generated confirmation number, not a placeholder.
- `night-audit` — exceptions detection (no-shows, late checkouts, open
  cashier shifts), a revenue/occupancy snapshot, and lock/reopen.
  **Documented, deliberate limitation**: because check-in posts a stay's
  *entire* room charge upfront (a Phase 2 design decision), "room revenue
  for businessDate" here means "room charges actually posted that day",
  not "room-nights consumed that day" — the traditional PMS nightly-
  posting model would require reworking check-in, which this pass didn't
  do. The lock is also a status flag, not an enforced write-block across
  every other module — reopening requires a permission (`night_audit.manage`)
  and a mandatory reason, but nothing currently stops, say, `FoliosService`
  from writing against a locked date. Both limitations are real and worth
  addressing before this goes into production use with a night-audit-
  dependent accounting workflow.
- `reports` gained `occupancy` (ADR/RevPAR/occupancy%, sourced from
  completed Night Audit snapshots — the audit is the system of record for
  "what happened on day X", not a live re-derivation) and `booking-source`
  (reservation count + estimated room revenue by source).

### Scope decision worth flagging

The `services` module (Phase 5) permission reuse note still applies; this
phase adds one more: there's no dedicated `services.*` permission set for
the "Other Services" catalog, and similarly no dedicated permission set
was invented for a few Phase 6 CRUD modules where an existing one fit
reasonably — documented in code comments at each such spot rather than
silently decided.

### Verification performed

Same four-layer approach as every phase since 3:

1. **Real Postgres, full schema.** Re-ran the hand-derived DDL (all 6
   phases now, including deferred FK constraints on `Reservation` added
   after `CorporateAccount`/`TravelAgent`/`GroupBooking` exist, since
   Postgres requires the referenced table to exist first) against a fresh
   Postgres 16 database — 46 tables, 34 enums, zero errors.
2. **RLS re-verified empirically on a new table**: inserted two tenants'
   `CorporateAccount` rows with deliberately similar confidential-sounding
   names, queried as a real non-superuser role scoped to each property,
   confirmed each only ever sees its own.
3. **24 new real unit tests** (112 total now, 17 suites): night audit's
   exception predicates and occupancy math; the complaint status graph;
   travel-agent commission calculation; and — the one this phase cared
   about most — a direct test that `ReservationsService.create()` actually
   calls `NotificationsService.notify()` with the real confirmation
   number, plus a test that an unavailable room type creates neither a
   reservation nor a notification.
4. **DI boot test re-run** — all 7 new modules resolve cleanly, including
   the new `ReservationsModule → NotificationsModule` dependency (added
   deliberately, not order-dependent on the root module's import array,
   which doesn't affect Nest's DI resolution regardless of listed order).

`npm test` runs all 17 suites / 112 tests.

## Phase 7: SaaS (Subscription Plans, Self-Registration, Platform Administration)

New backend modules:

- `plans` — `PLAN_CONFIG` (static, not DB-driven — see code comment on why)
  defines room/user limits and enabled feature keys per plan (STARTER/
  PROFESSIONAL/ENTERPRISE). `PlanLimitsService` is **actually wired into**
  `RoomsController.create` and `UsersController.create`, not left as an
  unused service — room limits are counted across the tenant's *entire*
  hotel group, not per-property, matching how a subscription is billed.
- **Plan-gated features**: `PlanFeatureGuard` + `@RequiresPlanFeature()`
  applied to POS, Inventory, Purchasing, and Night Audit — all
  Professional+ in this pass's config. A Super Admin bypasses this;
  everyone else gets a clear 403 naming their current plan.
- **Tenant status enforcement**: `TenantStatusGuard`, added to the global
  guard chain in a specific order — authentication, then "is this tenant
  even allowed to use the app right now" (suspended/trial-expired), then
  "is this feature in their plan", then "does this user have this
  permission". A suspended tenant or an expired trial blocks every
  non-Super-Admin request with a clear reason, before any permission
  check even runs.
- `self-signup` — public `POST /auth/register-hotel` (section 55):
  atomically creates a Tenant (`TRIAL`, 14-day `trialEndsAt`), a Property,
  the owner `User`, and their `UserProperty` (seeded `Hotel Owner` role)
  in one transaction, then auto-issues login tokens so the new owner
  lands straight in the app rather than having to log in separately.
  Rejects a duplicate email before touching the database, with nothing
  partially created.
- `tenants` (platform admin, Super-Admin-only, extended from Phase 1):
  `GET /tenants/:id/usage` (rooms/users used vs. plan limit, as a
  percentage), `POST /tenants/:id/suspend` (with a mandatory reason),
  `/activate`, and `/plan` (change subscription tier).

### What's deliberately NOT built in this pass

- **No payment/billing integration** for the subscription itself (Stripe,
  Paystack, etc.) — section 54 lists plans and section 78 says payment
  credentials must never be hard-coded; wiring a real payment processor
  for SaaS billing (as opposed to the hotel's own guest-facing payments,
  which Phase 3 already covers) is a distinct, large piece of work not
  attempted here.
- **No feature-flag admin UI/DB table** — `PLAN_CONFIG` is code, so
  changing what a plan includes means a deploy, not a Super Admin click.
  Documented as a intentional simplification in `plan-config.ts`, with
  the swap point identified (only `PlanLimitsService`/`PlanFeatureGuard`
  would need to change what they read from).
- **No trial-expiry reminder emails/notifications** — the guard blocks
  access once a trial has actually expired, but nothing proactively warns
  a tenant at, say, day 11 of 14. Section 44's `Notification` model
  (Phase 6) could carry this, but no automatic trigger was added for it.

### Verification performed

Same four-layer approach as every phase since 3:

1. **Real Postgres.** Re-ran the DDL (all 7 phases) against a fresh
   Postgres 16 — same 46 tables/34 enums as Phase 6 (no new tables this
   phase, only 3 new columns on `Tenant`), confirmed present with correct
   types via `\d "Tenant"`. Re-applied all 40 RLS policies — unchanged
   count, as expected, since `Tenant` itself deliberately has no RLS
   policy (only Super Admin or the self-signup transaction touch it
   directly; a real deployment's Super Admin connection uses a separate
   `BYPASSRLS` role, per `prisma/rls.sql`'s own comment from Phase 1).
2. **21 new real unit tests** (133 total now, 21 suites):
   `TenantStatusGuard` (suspension, trial expiry, Super Admin bypass —
   directly instantiated and invoked, not routed through HTTP, but
   exercising the exact same `canActivate` method a real request hits);
   `PlanFeatureGuard` (blocks STARTER from a Professional feature, allows
   PROFESSIONAL/ENTERPRISE through, ENTERPRISE's wildcard); `PlanLimitsService`
   (room limit counted tenant-wide — asserted against the actual Prisma
   `where` clause passed, not just the outcome — and user limit,
   including the never-blocks-ENTERPRISE case); and `SelfSignupService`
   (correct TRIAL status and ~14-day window asserted by computing the
   actual elapsed time rather than string-matching a value, property code
   uppercased, owner password never stored in plaintext, the Hotel Owner
   role ID actually used, tokens actually issued, and — importantly —
   that a duplicate-email attempt creates *nothing*, not even a partial
   Tenant row).
3. **DI boot test re-run** — all 3 new modules and 2 new global guards
   resolve cleanly.
4. **One honest gap**: the existing HTTP e2e suite (`test/http.e2e.spec.ts`)
   still passes unmodified, but only because none of its exercised routes
   trigger the new guards' DB-querying paths (no route it calls declares
   `@RequiresPlanFeature`, and its fake user has no `tenantId`, which
   `TenantStatusGuard` correctly treats as "nothing to check" rather than
   crashing — a real safe-default, not a masked bug, but also not the
   same as an end-to-end HTTP test of a *blocked* request). The guard-level
   unit tests above cover the blocking behavior directly instead; a fuller
   pass would add e2e cases for a suspended tenant and a plan-gated 403
   through the real HTTP pipeline, not just the guard in isolation.

`npm test` runs all 21 suites / 133 tests.

---

This completes all 7 phases of the original build prompt's incremental
plan (section 81). See section 82's acceptance-criteria end-to-end
scenario and section 83's final quality checklist in the original spec
for what a genuine pre-launch review should still cover beyond what's
been validated in this sandbox — in particular, everything gated on
`prisma generate` actually running against a network-unrestricted
environment (see the repeated note throughout this README), and the two
explicitly-flagged limitations in Phase 6 (night audit's revenue
attribution and its non-enforced write-lock).

## Frontend build-out (Phases 2-7 UI)

After the backend reached Phase 7, the frontend was extended to cover
every module — previously only auth, dashboard, and the room map existed.
Shared primitives (`Form.tsx`, `Modal.tsx`, `DataTable.tsx`) were built
first so ~25 feature pages didn't each reinvent table/form/modal
patterns. Related modules were grouped into tabbed pages (POS, Sales &
Partners, Guest Relations) to keep navigation usable rather than a flat
list of 25+ links — the sidebar is now organized into labeled sections
(Front Desk / Property Setup / Finance / Operations / Hospitality /
Sales & Guests), plus a separate `AdminLayout` for Super Admin platform
administration, gated on `user.isSuperAdmin`.

### A real bug this pass caught: page refresh silently logged everyone out

`POST /auth/refresh` only ever returned a new access token, never who the
user is. The frontend's silent-refresh-on-page-load flow set the token
but never called `setUser(...)`, so `user` stayed `null` after every
browser refresh even with a perfectly valid session — and `AppLayout`'s
`if (!user) return <Navigate to="/login" />` would then incorrectly bounce
a still-logged-in person back to the login page. This had been sitting in
the Phase 1 frontend code the entire time; nothing caught it because
there was no automated test exercising a page-reload scenario, and manual
review doesn't naturally think to check "what does state look like
immediately after a silent background refresh."

Fixed with a new `GET /auth/me` endpoint (JWT-protected, not `@Public()`)
that returns the authenticated user's public fields, called right after
a successful silent refresh. Verified with a new `http.e2e.spec.ts` case
that hits the real endpoint with no token (401) and with a valid token
(200, correct user shape, and — checked explicitly — the password hash is
never present in the response). Backend suite: 134 tests / 21 suites, all
passing after this change.

### Room-charge UX correction

Every "charge to room" flow (POS settlement, laundry delivery, service
orders) initially used a raw text field for the room ID before being
caught and fixed during the same pass — replaced with a dropdown of
*currently occupied* rooms (fetched from the real room map endpoint,
filtered to `OCCUPIED`), showing the room number and guest name, so
front-desk/restaurant staff never need to know or type a UUID.

### What's still not built in the frontend

- No drag-and-drop reservation calendar (section 10) — the list +
  live-availability-check UI covers the same double-booking-prevention
  need, not the visual calendar itself.
- No setup wizard (section 56) — a newly self-registered hotel lands on
  an empty dashboard and must find Room Types → Rooms → etc. in the nav
  themselves, rather than being walked through first-time setup.
- No email templates UI (section 45) — matches the backend, which also
  doesn't implement a real notification provider.
- POS/Laundry/Services settlement only supports one room-charge lookup
  by *currently occupied* status; a corporate direct-bill or a
  post-checkout adjustment isn't reachable from these screens.

Frontend verification for this whole build-out was `tsc -b` (clean) and
`vite build` (clean, 169 modules) after every phase — there is no
automated frontend test suite (no React Testing Library / Playwright
setup), which is precisely how the page-refresh bug above went
undetected for as long as it did. Adding frontend tests would be a
reasonable next investment given that history.
# hotel_mgt_system
