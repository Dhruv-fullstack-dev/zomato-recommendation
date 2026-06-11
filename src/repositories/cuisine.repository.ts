
import type { CreateCuisineInput, CuisineRow } from '@/database/schemas';

import { BaseRepository } from './base.repository';

import type { Pool, PoolClient } from 'pg';

export class CuisineRepository extends BaseRepository {
  constructor(pool: Pool) {
    super(pool);
  }

  async create(input: CreateCuisineInput): Promise<CuisineRow> {
    const result = await this.query<CuisineRow>(
      `INSERT INTO cuisines (name_normalized, display_name)
       VALUES ($1, $2)
       RETURNING *`,
      [input.name_normalized, input.display_name],
    );
    return result.rows[0]!;
  }

  async findOrCreate(input: CreateCuisineInput): Promise<CuisineRow> {
    const existing = await this.query<CuisineRow>(
      'SELECT * FROM cuisines WHERE name_normalized = $1',
      [input.name_normalized],
    );
    if (existing.rows.length > 0) {
      return existing.rows[0]!;
    }
    return this.create(input);
  }

  async findById(id: string): Promise<CuisineRow | null> {
    const result = await this.query<CuisineRow>('SELECT * FROM cuisines WHERE id = $1', [id]);
    return result.rows[0] ?? null;
  }

  async findByName(nameNormalized: string): Promise<CuisineRow | null> {
    const result = await this.query<CuisineRow>(
      'SELECT * FROM cuisines WHERE name_normalized = $1 LIMIT 1',
      [nameNormalized],
    );
    return result.rows[0] ?? null;
  }

  async findAll(): Promise<CuisineRow[]> {
    const result = await this.query<CuisineRow>(
      'SELECT * FROM cuisines ORDER BY display_name',
    );
    return result.rows;
  }

  async findByRestaurantId(restaurantId: string): Promise<CuisineRow[]> {
    const result = await this.query<CuisineRow>(
      `SELECT c.* FROM cuisines c
       JOIN restaurant_cuisines rc ON rc.cuisine_id = c.id
       WHERE rc.restaurant_id = $1
       ORDER BY c.display_name`,
      [restaurantId],
    );
    return result.rows;
  }

  /** Links a cuisine to a restaurant — idempotent (ON CONFLICT DO NOTHING). */
  async attachToRestaurant(
    restaurantId: string,
    cuisineId: string,
    client?: PoolClient,
  ): Promise<void> {
    const runner = client ?? this.pool;
    await runner.query(
      `INSERT INTO restaurant_cuisines (restaurant_id, cuisine_id)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [restaurantId, cuisineId],
    );
  }

  /** Bulk-attach multiple cuisines to a restaurant within one transaction. */
  async attachManyToRestaurant(restaurantId: string, cuisineIds: string[]): Promise<void> {
    if (cuisineIds.length === 0) return;
    await this.withTransaction(async (client) => {
      for (const id of cuisineIds) {
        await this.attachToRestaurant(restaurantId, id, client);
      }
    });
  }

  /**
   * Batch-fetches cuisine names for multiple restaurants in a single query.
   * Returns a Map keyed by restaurantId → array of normalised cuisine names.
   * Restaurants with no cuisines will not appear in the map.
   */
  async findByRestaurantIds(restaurantIds: string[]): Promise<Map<string, string[]>> {
    if (restaurantIds.length === 0) return new Map();

    const result = await this.query<{ restaurant_id: string; name_normalized: string }>(
      `SELECT rc.restaurant_id, c.name_normalized
       FROM restaurant_cuisines rc
       JOIN cuisines c ON c.id = rc.cuisine_id
       WHERE rc.restaurant_id = ANY($1::uuid[])
       ORDER BY rc.restaurant_id, c.name_normalized`,
      [restaurantIds],
    );

    const map = new Map<string, string[]>();
    for (const row of result.rows) {
      const list = map.get(row.restaurant_id) ?? [];
      list.push(row.name_normalized);
      map.set(row.restaurant_id, list);
    }
    return map;
  }
}
