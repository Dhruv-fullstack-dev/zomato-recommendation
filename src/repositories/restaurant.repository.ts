
import type {
  CreateRestaurantInput,
  PaginatedResult,
  PaginationParams,
  RestaurantFilterParams,
  RestaurantRow,
  RestaurantWithRelations,
} from '@/database/schemas';

import { BaseRepository } from './base.repository';

import type { Pool, PoolClient } from 'pg';

/** A complete restaurant payload for bulk insert — includes cuisine names. */
export interface RestaurantWithCuisines extends CreateRestaurantInput {
  cuisineNames?: string[];
}

export class RestaurantRepository extends BaseRepository {
  constructor(pool: Pool) {
    super(pool);
  }

  async create(
    input: CreateRestaurantInput,
    client?: PoolClient,
  ): Promise<RestaurantRow> {
    const runner = client ?? this.pool;
    const result = await runner.query<RestaurantRow>(
      `INSERT INTO restaurants
         (name, location_id, rating, votes, cost_for_two, cost_min, cost_max,
          rest_type, dish_liked, online_order, book_table, address, phone, url,
          listed_in_type, listed_in_city, reviews_raw, menu_raw, ingested_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING *`,
      [
        input.name,
        input.location_id,
        input.rating ?? null,
        input.votes ?? 0,
        input.cost_for_two ?? null,
        input.cost_min ?? null,
        input.cost_max ?? null,
        input.rest_type ?? null,
        input.dish_liked ?? null,
        input.online_order ?? false,
        input.book_table ?? false,
        input.address ?? null,
        input.phone ?? null,
        input.url ?? null,
        input.listed_in_type ?? null,
        input.listed_in_city ?? null,
        input.reviews_raw ?? null,
        input.menu_raw ?? null,
        input.ingested_at,
      ],
    );
    return result.rows[0]!;
  }

  /**
   * Inserts a batch of restaurants (with optional cuisines) in a single transaction.
   * For each restaurant, cuisines are resolved via findOrCreate on the cuisines table
   * and linked via the restaurant_cuisines junction.
   *
   * The caller is responsible for resolving location_id before calling this method.
   */
  async bulkInsert(records: RestaurantWithCuisines[]): Promise<RestaurantRow[]> {
    const inserted: RestaurantRow[] = [];

    await this.withTransaction(async (client) => {
      for (const record of records) {
        const { cuisineNames, ...input } = record;
        const row = await this.create(input, client);
        inserted.push(row);

        if (cuisineNames && cuisineNames.length > 0) {
          for (const name of cuisineNames) {
            const normalized = name.toLowerCase().trim();
            // find-or-create cuisine
            const existing = await client.query<{ id: string }>(
              'SELECT id FROM cuisines WHERE name_normalized = $1',
              [normalized],
            );
            let cuisineId: string;
            if (existing.rows.length > 0) {
              cuisineId = existing.rows[0]!.id;
            } else {
              const inserted2 = await client.query<{ id: string }>(
                `INSERT INTO cuisines (name_normalized, display_name)
                 VALUES ($1, $2)
                 RETURNING id`,
                [normalized, name.trim()],
              );
              cuisineId = inserted2.rows[0]!.id;
            }
            await client.query(
              `INSERT INTO restaurant_cuisines (restaurant_id, cuisine_id)
               VALUES ($1, $2) ON CONFLICT DO NOTHING`,
              [row.id, cuisineId],
            );
          }
        }
      }
    });

    return inserted;
  }

  async findById(id: string): Promise<RestaurantRow | null> {
    const result = await this.query<RestaurantRow>(
      'SELECT * FROM restaurants WHERE id = $1',
      [id],
    );
    return result.rows[0] ?? null;
  }

  /** findById with location name + cuisine array eagerly loaded. */
  async findByIdWithRelations(id: string): Promise<RestaurantWithRelations | null> {
    const result = await this.query<
      RestaurantRow & { location_name: string; location_display: string; cuisine_names: string }
    >(
      `SELECT r.*,
              l.name_normalized AS location_name,
              l.display_name    AS location_display,
              COALESCE(
                string_agg(c.name_normalized, ',' ORDER BY c.name_normalized),
                ''
              ) AS cuisine_names
       FROM restaurants r
       JOIN locations l ON l.id = r.location_id
       LEFT JOIN restaurant_cuisines rc ON rc.restaurant_id = r.id
       LEFT JOIN cuisines c ON c.id = rc.cuisine_id
       WHERE r.id = $1
       GROUP BY r.id, l.name_normalized, l.display_name`,
      [id],
    );

    const row = result.rows[0];
    if (!row) return null;

    return {
      ...row,
      cuisines: row.cuisine_names ? row.cuisine_names.split(',') : [],
    };
  }

  /**
   * Hard-filter query — returns restaurants matching all provided criteria.
   * This is Stage 1 of the recommendation pipeline (Section 4.1 of architecture).
   */
  async filter(params: RestaurantFilterParams): Promise<RestaurantRow[]> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (params.locationId) {
      conditions.push(`r.location_id = $${idx++}`);
      values.push(params.locationId);
    }

    if (params.minRating != null) {
      conditions.push(`r.rating >= $${idx++}`);
      values.push(params.minRating);
    }

    if (params.cuisineIds && params.cuisineIds.length > 0) {
      conditions.push(
        `EXISTS (
          SELECT 1 FROM restaurant_cuisines rc2
          WHERE rc2.restaurant_id = r.id
            AND rc2.cuisine_id = ANY($${idx++}::uuid[])
        )`,
      );
      values.push(params.cuisineIds);
    }

    if (params.costMin != null) {
      conditions.push(
        `(r.cost_for_two >= $${idx} OR r.cost_min >= $${idx} OR r.cost_max >= $${idx})`,
      );
      values.push(params.costMin);
      idx++;
    }

    if (params.costMax != null) {
      conditions.push(
        `(r.cost_for_two <= $${idx} OR r.cost_min <= $${idx} OR r.cost_max <= $${idx})`,
      );
      values.push(params.costMax);
      idx++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const limit = params.limit ?? 100;
    const offset = params.offset ?? 0;

    const sql = `
      SELECT r.*
      FROM restaurants r
      ${where}
      ORDER BY r.rating DESC NULLS LAST, r.votes DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    values.push(limit, offset);

    const result = await this.query<RestaurantRow>(sql, values as unknown[]);
    return result.rows;
  }

  /** Full-text / trigram search on restaurant name. */
  async search(query: string, limit = 20): Promise<RestaurantRow[]> {
    const result = await this.query<RestaurantRow>(
      `SELECT * FROM restaurants
       WHERE name % $1
       ORDER BY similarity(name, $1) DESC, votes DESC
       LIMIT $2`,
      [query, limit],
    );
    return result.rows;
  }

  async count(): Promise<number> {
    const result = await this.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM restaurants');
    return parseInt(result.rows[0]!.count, 10);
  }

  async findAll(params: PaginationParams = {}): Promise<PaginatedResult<RestaurantRow>> {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
    const offset = (page - 1) * pageSize;

    const [rows, total] = await Promise.all([
      this.query<RestaurantRow>(
        'SELECT * FROM restaurants ORDER BY rating DESC NULLS LAST, votes DESC LIMIT $1 OFFSET $2',
        [pageSize, offset],
      ),
      this.count(),
    ]);

    return {
      items: rows.rows,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }
}
