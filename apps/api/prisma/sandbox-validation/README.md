# Sandbox validation artifacts

These files are **not part of the application** — they exist because the
sandbox this project was built in cannot reach `binaries.prisma.sh`, so
`prisma generate` / `prisma migrate` / `prisma validate` could not run to
verify `schema.prisma` for real. Rather than trust a manual re-read of the
schema, these were used to prove the schema and RLS design actually work
against a real PostgreSQL instance:

- **`schema-ddl-manual-check.sql`** — DDL hand-derived field-by-field from
  `../schema.prisma`, executed against a real local Postgres 16. Every
  table, enum, foreign key, and index in the current schema was created
  without error.
- **`sample-test-data.sql`** — two separate tenants/properties/rooms/
  reservations, used to empirically test Row-Level Security: connected as
  a real non-superuser DB role, scoped via `SET app.current_property_id`/
  `app.current_tenant_id`, and confirmed Tenant B's rooms, reservations,
  and guest were genuinely invisible while scoped to Tenant A (and vice
  versa) — and that an unscoped session sees zero rows, not everything.
  The same data was used to run the exact overlap-counting query
  `AvailabilityService` issues, confirming double-booking prevention
  (including the same-day-turnover edge case) against real rows.

**These will drift from `schema.prisma` over time** if the schema changes
and these files aren't updated — they are a point-in-time verification
artifact, not a substitute for running real Prisma migrations once you're
in an environment that can reach `binaries.prisma.sh`. Once you can run
`prisma migrate dev` normally, these files are no longer needed and can be
deleted.
