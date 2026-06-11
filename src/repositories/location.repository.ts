
import type { CreateLocationInput, LocationRow } from '@/database/schemas';

import { BaseRepository } from './base.repository';

import type { Pool } from 'pg';

export class LocationRepository extends BaseRepository {
  constructor(pool: Pool) {
    super(pool);
  }

  async create(input: CreateLocationInput): Promise<LocationRow> {
    const result = await this.query<LocationRow>(
      `INSERT INTO locations (name_normalized, display_name, city)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [input.name_normalized, input.display_name, input.city ?? 'Bangalore'],
    );
    return result.rows[0]!;
  }

  /**
   * Returns the existing location for (name_normalized, city) if it exists,
   * otherwise inserts it and returns the new row.
   */
  async findOrCreate(input: CreateLocationInput): Promise<LocationRow> {
    const city = input.city ?? 'Bangalore';

    const existing = await this.query<LocationRow>(
      `SELECT * FROM locations
       WHERE name_normalized = $1 AND city = $2`,
      [input.name_normalized, city],
    );
    if (existing.rows.length > 0) {
      return existing.rows[0]!;
    }

    return this.create({ ...input, city });
  }

  async findById(id: string): Promise<LocationRow | null> {
    const result = await this.query<LocationRow>('SELECT * FROM locations WHERE id = $1', [id]);
    return result.rows[0] ?? null;
  }

  async findByName(nameNormalized: string): Promise<LocationRow | null> {
    const result = await this.query<LocationRow>(
      'SELECT * FROM locations WHERE name_normalized = $1 LIMIT 1',
      [nameNormalized],
    );
    return result.rows[0] ?? null;
  }

  /** Fuzzy search using pg_trgm (requires the GIN index on name_normalized). */
  async search(query: string, limit = 20): Promise<LocationRow[]> {
    const result = await this.query<LocationRow>(
      `SELECT * FROM locations
       WHERE name_normalized % $1
       ORDER BY similarity(name_normalized, $1) DESC
       LIMIT $2`,
      [query.toLowerCase(), limit],
    );
    return result.rows;
  }

  async findAll(): Promise<LocationRow[]> {
    const result = await this.query<LocationRow>(
      'SELECT * FROM locations ORDER BY display_name',
    );
    return result.rows;
  }
}
