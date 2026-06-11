/**
 * Tests for CuisineRepository.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CuisineRow } from '@/database/schemas';
import { CuisineRepository } from '@/repositories/cuisine.repository';

import type { Pool, QueryResult } from 'pg';

const CUISINE: CuisineRow = {
  id: 'cui-uuid-1',
  name_normalized: 'north indian',
  display_name: 'North Indian',
  created_at: new Date('2026-01-01'),
};

function makePool(rows: unknown[] = []): Pool {
  return {
    query: vi.fn().mockResolvedValue({ rows, rowCount: rows.length } as unknown as QueryResult),
    connect: vi.fn().mockResolvedValue({
      query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
      release: vi.fn(),
    }),
    end: vi.fn(),
  } as unknown as Pool;
}

describe('CuisineRepository', () => {
  let pool: Pool;
  let repo: CuisineRepository;

  beforeEach(() => {
    pool = makePool([CUISINE]);
    repo = new CuisineRepository(pool);
  });

  describe('create()', () => {
    it('inserts a cuisine and returns the created row', async () => {
      const result = await repo.create({ name_normalized: 'north indian', display_name: 'North Indian' });
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO cuisines'),
        ['north indian', 'North Indian'],
      );
      expect(result.id).toBe(CUISINE.id);
    });
  });

  describe('findOrCreate()', () => {
    it('returns existing row when found', async () => {
      const result = await repo.findOrCreate({ name_normalized: 'north indian', display_name: 'North Indian' });
      expect(result.id).toBe(CUISINE.id);
      expect(pool.query).toHaveBeenCalledOnce();
    });

    it('inserts when not found', async () => {
      (pool.query as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({ rows: [], rowCount: 0 })
        .mockResolvedValueOnce({ rows: [CUISINE], rowCount: 1 });

      const result = await repo.findOrCreate({ name_normalized: 'north indian', display_name: 'North Indian' });
      expect(result.id).toBe(CUISINE.id);
      expect(pool.query).toHaveBeenCalledTimes(2);
    });
  });

  describe('findById()', () => {
    it('returns cuisine when found', async () => {
      expect(await repo.findById(CUISINE.id)).toEqual(CUISINE);
    });

    it('returns null when not found', async () => {
      pool = makePool([]);
      repo = new CuisineRepository(pool);
      expect(await repo.findById('missing')).toBeNull();
    });
  });

  describe('findByName()', () => {
    it('returns cuisine by normalised name', async () => {
      const result = await repo.findByName('north indian');
      expect(result?.name_normalized).toBe('north indian');
    });
  });

  describe('findAll()', () => {
    it('returns all cuisines', async () => {
      pool = makePool([CUISINE, { ...CUISINE, id: 'cui-2', name_normalized: 'south indian' }]);
      repo = new CuisineRepository(pool);
      expect(await repo.findAll()).toHaveLength(2);
    });
  });

  describe('findByRestaurantId()', () => {
    it('queries via restaurant_cuisines join', async () => {
      await repo.findByRestaurantId('rest-uuid-1');
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('restaurant_cuisines'),
        ['rest-uuid-1'],
      );
    });
  });

  describe('attachToRestaurant()', () => {
    it('inserts into restaurant_cuisines with ON CONFLICT DO NOTHING', async () => {
      await repo.attachToRestaurant('rest-uuid-1', CUISINE.id);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('ON CONFLICT DO NOTHING'),
        ['rest-uuid-1', CUISINE.id],
      );
    });
  });

  describe('attachManyToRestaurant()', () => {
    it('does nothing for empty array', async () => {
      await repo.attachManyToRestaurant('rest-uuid-1', []);
      expect(pool.query).not.toHaveBeenCalled();
    });

    it('attaches each cuisine in a transaction', async () => {
      const mockClient = {
        query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
        release: vi.fn(),
      };
      vi.mocked(pool.connect).mockResolvedValue(mockClient as never);

      await repo.attachManyToRestaurant('rest-uuid-1', [CUISINE.id, 'cui-2']);
      // BEGIN + 2 inserts + COMMIT = at least 4 calls
      expect(mockClient.query.mock.calls.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('findByRestaurantIds()', () => {
    it('returns an empty Map for empty input without querying', async () => {
      const result = await repo.findByRestaurantIds([]);
      expect(result.size).toBe(0);
      expect(pool.query).not.toHaveBeenCalled();
    });

    it('queries restaurant_cuisines for the given ids', async () => {
      pool = makePool([
        { restaurant_id: 'r-1', name_normalized: 'north indian' },
        { restaurant_id: 'r-1', name_normalized: 'mughlai' },
      ]);
      repo = new CuisineRepository(pool);

      const result = await repo.findByRestaurantIds(['r-1']);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('restaurant_cuisines'),
        [['r-1']],
      );
      expect(result.get('r-1')).toEqual(['north indian', 'mughlai']);
    });

    it('maps multiple restaurants correctly', async () => {
      pool = makePool([
        { restaurant_id: 'r-1', name_normalized: 'south indian' },
        { restaurant_id: 'r-2', name_normalized: 'chinese' },
      ]);
      repo = new CuisineRepository(pool);

      const result = await repo.findByRestaurantIds(['r-1', 'r-2']);

      expect(result.get('r-1')).toEqual(['south indian']);
      expect(result.get('r-2')).toEqual(['chinese']);
    });
  });
});
