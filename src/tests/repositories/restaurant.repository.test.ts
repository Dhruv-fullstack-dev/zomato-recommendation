/**
 * Tests for RestaurantRepository.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RestaurantRow } from '@/database/schemas';
import { RestaurantRepository } from '@/repositories/restaurant.repository';

import type { Pool, PoolClient, QueryResult } from 'pg';

const NOW = new Date('2026-01-01');

const REST: RestaurantRow = {
  id: 'rest-uuid-1',
  name: 'Jalsa',
  location_id: 'loc-uuid-1',
  rating: 4.1,
  votes: 775,
  cost_for_two: 800,
  cost_min: 800,
  cost_max: 800,
  rest_type: 'Casual Dining',
  dish_liked: 'Pasta',
  online_order: true,
  book_table: false,
  address: '942, 21st Main Road',
  phone: '080 42297555',
  url: 'https://www.zomato.com/bangalore/jalsa',
  listed_in_type: 'Buffet',
  listed_in_city: 'Banashankari',
  reviews_raw: null,
  menu_raw: null,
  ingested_at: NOW,
  created_at: NOW,
  updated_at: NOW,
};

type MockFn = ReturnType<typeof vi.fn>;

function makePool(rows: unknown[] = []): Pool & { connect: MockFn; query: MockFn } {
  return {
    query: vi.fn().mockResolvedValue({ rows, rowCount: rows.length } as unknown as QueryResult),
    connect: vi.fn(),
    end: vi.fn(),
  } as unknown as Pool & { connect: MockFn; query: MockFn };
}

describe('RestaurantRepository', () => {
  let pool: ReturnType<typeof makePool>;
  let repo: RestaurantRepository;

  beforeEach(() => {
    pool = makePool([REST]);
    repo = new RestaurantRepository(pool);
  });

  describe('create()', () => {
    it('inserts a restaurant and returns the row', async () => {
      const result = await repo.create({
        name: 'Jalsa',
        location_id: 'loc-uuid-1',
        rating: 4.1,
        votes: 775,
        ingested_at: NOW,
      });
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO restaurants'),
        expect.any(Array),
      );
      expect(result.id).toBe(REST.id);
    });

    it('defaults votes to 0 and online_order/book_table to false', async () => {
      await repo.create({ name: 'Test', location_id: 'loc-1', ingested_at: NOW });
      const [, params] = pool.query.mock.calls[0] as [string, unknown[]];
      expect(params![3]).toBe(0);      // votes
      expect(params![9]).toBe(false);  // online_order
      expect(params![10]).toBe(false); // book_table
    });
  });

  describe('findById()', () => {
    it('returns the restaurant when found', async () => {
      expect(await repo.findById('rest-uuid-1')).toEqual(REST);
    });

    it('returns null when not found', async () => {
      pool = makePool([]);
      repo = new RestaurantRepository(pool);
      expect(await repo.findById('missing')).toBeNull();
    });
  });

  describe('filter()', () => {
    it('returns all restaurants when no filters provided', async () => {
      const results = await repo.filter({});
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY r.rating DESC'),
        expect.any(Array),
      );
      expect(results).toHaveLength(1);
    });

    it('adds location filter when locationId is provided', async () => {
      await repo.filter({ locationId: 'loc-uuid-1' });
      const [sql] = pool.query.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain('r.location_id');
    });

    it('adds rating filter when minRating is provided', async () => {
      await repo.filter({ minRating: 3.5 });
      const [sql, params] = pool.query.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain('r.rating >=');
      expect(params).toContain(3.5);
    });

    it('adds cuisine subquery when cuisineIds are provided', async () => {
      await repo.filter({ cuisineIds: ['cui-1', 'cui-2'] });
      const [sql] = pool.query.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain('restaurant_cuisines');
    });

    it('applies default limit of 100', async () => {
      await repo.filter({});
      const [, params] = pool.query.mock.calls[0] as [string, unknown[]];
      expect(params).toContain(100);
    });
  });

  describe('search()', () => {
    it('uses trigram similarity search', async () => {
      await repo.search('jalsa');
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('similarity'),
        ['jalsa', 20],
      );
    });
  });

  describe('count()', () => {
    it('returns the total count as a number', async () => {
      pool = makePool([{ count: '42' }]);
      repo = new RestaurantRepository(pool);
      expect(await repo.count()).toBe(42);
    });
  });

  describe('findAll()', () => {
    it('returns a paginated result with correct metadata', async () => {
      const poolMock = {
        query: vi.fn()
          .mockResolvedValueOnce({ rows: [REST], rowCount: 1 })
          .mockResolvedValueOnce({ rows: [{ count: '1' }], rowCount: 1 }),
        connect: vi.fn(),
        end: vi.fn(),
      } as unknown as Pool;
      repo = new RestaurantRepository(poolMock);

      const result = await repo.findAll({ page: 1, pageSize: 10 });
      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.totalPages).toBe(1);
    });

    it('clamps page to minimum 1', async () => {
      const poolMock = {
        query: vi.fn()
          .mockResolvedValueOnce({ rows: [], rowCount: 0 })
          .mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 }),
        connect: vi.fn(),
        end: vi.fn(),
      } as unknown as Pool;
      repo = new RestaurantRepository(poolMock);
      const result = await repo.findAll({ page: -5 });
      expect(result.page).toBe(1);
    });

    it('clamps pageSize to maximum 100', async () => {
      const poolMock = {
        query: vi.fn()
          .mockResolvedValueOnce({ rows: [], rowCount: 0 })
          .mockResolvedValueOnce({ rows: [{ count: '0' }], rowCount: 1 }),
        connect: vi.fn(),
        end: vi.fn(),
      } as unknown as Pool;
      repo = new RestaurantRepository(poolMock);
      const result = await repo.findAll({ pageSize: 9999 });
      expect(result.pageSize).toBe(100);
    });
  });

  describe('bulkInsert()', () => {
    it('inserts all records and returns them', async () => {
      const mockClient = {
        query: vi.fn()
          .mockImplementation(async (sql: string) => {
            if (typeof sql === 'string' && sql.includes('INSERT INTO restaurants')) {
              return { rows: [REST], rowCount: 1 };
            }
            if (typeof sql === 'string' && sql.includes('SELECT id FROM cuisines')) {
              return { rows: [], rowCount: 0 };
            }
            if (typeof sql === 'string' && sql.includes('INSERT INTO cuisines')) {
              return { rows: [{ id: 'cui-new-1' }], rowCount: 1 };
            }
            return { rows: [], rowCount: 0 };
          }),
        release: vi.fn(),
      } as unknown as PoolClient;
      pool.connect.mockResolvedValue(mockClient);

      const inserted = await repo.bulkInsert([
        {
          name: 'Jalsa',
          location_id: 'loc-uuid-1',
          ingested_at: NOW,
          cuisineNames: ['North Indian'],
        },
      ]);
      expect(inserted).toHaveLength(1);
      expect(inserted[0]?.name).toBe('Jalsa');
    });
  });
});
