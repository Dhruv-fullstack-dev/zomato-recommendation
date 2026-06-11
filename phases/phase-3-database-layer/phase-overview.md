# Phase 3 — Database Layer

## Objective

Establish the PostgreSQL persistence layer for the Zomato recommendation platform:
connection pooling, schema migrations, repository abstractions, seeding from the Phase 2
normalized dataset, and an enriched health check endpoint.

## Scope

| In scope | Out of scope |
|---|---|
| PostgreSQL connection pool | Recommendation engine schema |
| Initial schema + migration runner | Gemini integration tables |
| RestaurantRepository, LocationRepository, CuisineRepository | Frontend data fetching |
| Seeder: `npm run db:seed` | Any additional API endpoints |
| Health endpoint: `/api/health` with DB status | Redis / caching layer |

## Architecture decisions

### Raw SQL, no ORM
`node-postgres` (`pg`) Pool with raw SQL was chosen over Drizzle or Prisma because the
architecture specifies prepared statements and index tuning — an ORM would obscure the
query plans we need to reason about for the recommendation engine in Phase 4.

### Lazy pool singleton
`getPool()` in `src/database/connection.ts` initialises the pool on the first call only.
This keeps the module import side-effect-free (important for test mocking) and avoids
creating connections during the build step when `DATABASE_URL` may be absent.

### Schema migrations
A custom `MigrationRunner` class was written (no migration tool like Flyway or db-migrate)
to keep the dependency graph minimal. Migrations run inside transactions; failures trigger
rollback. Applied migrations are tracked in the `schema_migrations` table.

### Repository layer
Three repositories with constructor injection of `Pool`:
- `LocationRepository` — findOrCreate by normalised name
- `CuisineRepository` — findOrCreate + junction management
- `RestaurantRepository` — full CRUD + filter + bulk insert with cuisines

All inherit from `BaseRepository` which provides `query<T>()` and `withTransaction()`.

## File structure

```
src/
  database/
    connection.ts         lazy Pool singleton
    health.ts             checkDatabaseHealth() for /api/health
    migrations/
      runner.ts           MigrationRunner class
      001_initial_schema.sql
      001_initial_schema.down.sql
    schemas/
      restaurant.schema.ts
      location.schema.ts
      cuisine.schema.ts
      index.ts
    index.ts
  repositories/
    base.repository.ts
    restaurant.repository.ts
    location.repository.ts
    cuisine.repository.ts
    index.ts
  app/api/health/
    route.ts              (updated) async GET with DB status
scripts/
  db-migrate.ts           CLI: npm run db:migrate [-- --rollback]
  db-seed.ts              CLI: npm run db:seed [-- --input <path>]
src/tests/
  database/
    connection.test.ts
    health.test.ts
    health-route.test.ts
    migration-runner.test.ts
  repositories/
    restaurant.repository.test.ts
    location.repository.test.ts
    cuisine.repository.test.ts
```
