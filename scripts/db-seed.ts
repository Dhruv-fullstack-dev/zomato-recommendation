/**
 * CLI: npm run db:seed [-- --input /path/to/file.json]
 *
 * Reads the Phase 2 normalized dataset (default: data/processed/restaurants.normalized.json)
 * and inserts all records into the database via the repository layer.
 *
 * Safe to run multiple times — location and cuisine rows use findOrCreate,
 * but restaurant rows are inserted fresh each run. Run db:seed only on an
 * empty database or after truncating the restaurants table.
 */

import * as fs from 'fs/promises';
import * as path from 'path';

import { createPool } from '@/database/connection';
import { CuisineRepository } from '@/repositories/cuisine.repository';
import { LocationRepository } from '@/repositories/location.repository';
import { RestaurantRepository } from '@/repositories/restaurant.repository';

interface NormalizedRecord {
  id: string;
  name: string;
  location: string;
  rating: number | null;
  votes: number;
  cuisines: string[];
  cost_for_two: number | null;
  cost_min: number | null;
  cost_max: number | null;
  rest_type: string | null;
  dish_liked: string | null;
  online_order: boolean;
  book_table: boolean;
  address: string | null;
  phone: string | null;
  url: string | null;
  listed_in_type: string | null;
  listed_in_city: string | null;
  reviews_raw: string | null;
  menu_raw: string | null;
  ingested_at: string;
}

async function main(): Promise<void> {
  const url = process.env['DATABASE_URL'];
  if (!url) {
    console.error('Error: DATABASE_URL environment variable is not set.');
    process.exit(1);
  }

  const inputIdx = process.argv.indexOf('--input');
  const inputArg = inputIdx !== -1 ? process.argv[inputIdx + 1] : undefined;
  const defaultInput = path.resolve(process.cwd(), 'data/processed/restaurants.normalized.json');
  const inputPath = inputArg ?? defaultInput;

  console.log(`Reading normalized records from: ${inputPath}`);
  const raw = await fs.readFile(inputPath, 'utf-8');
  const records: NormalizedRecord[] = JSON.parse(raw) as NormalizedRecord[];
  console.log(`Loaded ${records.length} records.`);

  const pool = createPool(url);
  const locationRepo = new LocationRepository(pool);
  const cuisineRepo = new CuisineRepository(pool);
  const restaurantRepo = new RestaurantRepository(pool);

  let inserted = 0;
  let failed = 0;

  console.log('Seeding…');

  for (const record of records) {
    try {
      const location = await locationRepo.findOrCreate({
        name_normalized: record.location,
        display_name: record.location
          .split(' ')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' '),
        city: record.listed_in_city ?? 'Bangalore',
      });

      const restaurant = await restaurantRepo.create({
        name: record.name,
        location_id: location.id,
        rating: record.rating,
        votes: record.votes,
        cost_for_two: record.cost_for_two,
        cost_min: record.cost_min,
        cost_max: record.cost_max,
        rest_type: record.rest_type,
        dish_liked: record.dish_liked,
        online_order: record.online_order,
        book_table: record.book_table,
        address: record.address,
        phone: record.phone,
        url: record.url,
        listed_in_type: record.listed_in_type,
        listed_in_city: record.listed_in_city,
        reviews_raw: record.reviews_raw,
        menu_raw: record.menu_raw,
        ingested_at: new Date(record.ingested_at),
      });

      for (const cuisineName of record.cuisines) {
        const cuisine = await cuisineRepo.findOrCreate({
          name_normalized: cuisineName,
          display_name: cuisineName
            .split(' ')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' '),
        });
        await cuisineRepo.attachToRestaurant(restaurant.id, cuisine.id);
      }

      inserted++;
      if (inserted % 100 === 0) {
        console.log(`  ${inserted} / ${records.length} inserted…`);
      }
    } catch (err) {
      console.error(`  Failed to insert "${record.name}": ${String(err)}`);
      failed++;
    }
  }

  await pool.end();

  console.log(`\nSeed complete.`);
  console.log(`  Inserted: ${inserted}`);
  console.log(`  Failed:   ${failed}`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Seed failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
