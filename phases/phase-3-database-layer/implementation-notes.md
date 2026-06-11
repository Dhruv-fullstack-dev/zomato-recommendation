# Phase 3 — Implementation Notes

## Key design choices

### `QueryRows<T>` wrapper in BaseRepository

`pg`'s `QueryResult<T>` requires `T extends QueryResultRow` (i.e. `{ [key: string]: any }`).
Our typed row interfaces (`RestaurantRow`, `LocationRow`, `CuisineRow`) do not carry an index
signature — adding one would defeat the point of typed rows. The solution was to define a
lightweight `QueryRows<T>` interface:

```ts
export interface QueryRows<T> {
  rows: T[];
  rowCount: number | null;
}
```

`BaseRepository.query<T>()` casts the pg result to this type at the boundary. All repository
code uses `QueryRows<T>` rather than the pg-native type.

### findOrCreate idiom

`LocationRepository.findOrCreate()` and `CuisineRepository.findOrCreate()` issue a SELECT first
and INSERT only on miss. This is intentionally not wrapped in an ON CONFLICT clause at the app
level because we still use `UNIQUE` constraints in the schema as the authoritative guard against
race conditions (the DB will reject true concurrent duplicates).

### pg_trgm GIN indexes

`001_initial_schema.sql` installs `CREATE EXTENSION IF NOT EXISTS pg_trgm` and creates GIN
trigram indexes on `locations.name_normalized` and `restaurants.name`. The `LocationRepository.search()`
and `RestaurantRepository.search()` methods use the `%` operator (trigram similarity) for
fuzzy text matching. These queries require a minimum similarity threshold (0.3 default) — Neon
and standard PostgreSQL both support this.

### SSL handling

`createPool()` enables `ssl: { rejectUnauthorized: false }` when the connection string contains
`neon.tech` or `sslmode=require`. This handles Neon's free-tier requirement without forcing SSL
in local development.

### Seeder idempotency

`db-seed.ts` uses `findOrCreate` for locations and cuisines so re-seeding an empty restaurants
table won't create duplicate locations/cuisines. However, restaurants themselves are INSERT (no
upsert) — the seeder is designed to run once on a fresh database.

### Crypto polyfill in tests

`src/tests/setup.ts` now adds:

```ts
import { webcrypto } from 'crypto';
if (!globalThis.crypto) {
  globalThis.crypto = webcrypto;
}
```

Vitest's `node` environment does not always expose `globalThis.crypto`. This polyfill is harmless
in Node 20 (where WebCrypto is a native global) but ensures the ingestion tests continue to pass
across minor runtime variations.

## Migration strategy

Running `npm run db:migrate` against a fresh database:
1. Creates `schema_migrations` if not present
2. Reads `.sql` files from `src/database/migrations/` alphabetically
3. Skips files already recorded in `schema_migrations`
4. Runs each new migration in a transaction — rolls back and rethrows on failure

Running `npm run db:migrate -- --rollback`:
1. Reads the most recently applied name from `schema_migrations`
2. Locates the corresponding `.down.sql` file
3. Runs the rollback SQL and removes the migration record

## Index coverage (architecture §5.7)

| Index | Column(s) | Type | Purpose |
|---|---|---|---|
| `idx_restaurants_location_id` | `location_id` | btree | FK join |
| `idx_locations_name_normalized` | `name_normalized` | btree | exact lookup |
| `idx_locations_name_trgm` | `name_normalized` | GIN / trgm | fuzzy search |
| `idx_restaurants_rating` | `rating DESC` | btree | sort/filter |
| `idx_restaurants_votes` | `votes DESC` | btree | popularity sort |
| `idx_restaurant_cuisines_cuisine_id` | `cuisine_id` | btree | join |
| `idx_restaurant_cuisines_restaurant_id` | `restaurant_id` | btree | join |
| `idx_restaurants_cost_for_two` | `cost_for_two` | partial btree | range filter |
| `idx_restaurants_location_rating` | `(location_id, rating DESC)` | composite | recommendation Stage 1 |
| `idx_restaurants_name_trgm` | `name` | GIN / trgm | name search |
