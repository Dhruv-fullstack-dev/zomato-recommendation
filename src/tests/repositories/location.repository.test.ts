/**
 * Tests for LocationRepository.
 * Uses a mock Pool — no real database needed.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { LocationRow } from '@/database/schemas';
import { LocationRepository } from '@/repositories/location.repository';

import type { Pool, QueryResult } from 'pg';

const LOC: LocationRow = {
  id: 'loc-uuid-1',
  name_normalized: 'indiranagar',
  display_name: 'Indiranagar',
  city: 'Bangalore',
  created_at: new Date('2026-01-01'),
};

function makePool(rows: unknown[] = []): Pool {
  return {
    query: vi.fn().mockResolvedValue({ rows, rowCount: rows.length } as unknown as QueryResult),
    connect: vi.fn(),
    end: vi.fn(),
  } as unknown as Pool;
}

describe('LocationRepository', () => {
  let pool: Pool;
  let repo: LocationRepository;

  beforeEach(() => {
    pool = makePool([LOC]);
    repo = new LocationRepository(pool);
  });

  describe('create()', () => {
    it('inserts a location and returns the created row', async () => {
      const result = await repo.create({
        name_normalized: 'indiranagar',
        display_name: 'Indiranagar',
        city: 'Bangalore',
      });
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO locations'),
        ['indiranagar', 'Indiranagar', 'Bangalore'],
      );
      expect(result.id).toBe('loc-uuid-1');
    });

    it('defaults city to Bangalore when not provided', async () => {
      await repo.create({ name_normalized: 'koramangala', display_name: 'Koramangala' });
      expect(pool.query).toHaveBeenCalledWith(
        expect.any(String),
        ['koramangala', 'Koramangala', 'Bangalore'],
      );
    });
  });

  describe('findOrCreate()', () => {
    it('returns the existing row when one is found', async () => {
      const result = await repo.findOrCreate({
        name_normalized: 'indiranagar',
        display_name: 'Indiranagar',
      });
      expect(result.id).toBe(LOC.id);
      expect(pool.query).toHaveBeenCalledOnce();
    });

    it('inserts and returns a new row when none exists', async () => {
      (pool.query as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({ rows: [], rowCount: 0 })
        .mockResolvedValueOnce({ rows: [LOC], rowCount: 1 });

      const result = await repo.findOrCreate({
        name_normalized: 'indiranagar',
        display_name: 'Indiranagar',
      });
      expect(pool.query).toHaveBeenCalledTimes(2);
      expect(result.id).toBe(LOC.id);
    });
  });

  describe('findById()', () => {
    it('returns the location when found', async () => {
      const result = await repo.findById('loc-uuid-1');
      expect(result).toEqual(LOC);
    });

    it('returns null when not found', async () => {
      pool = makePool([]);
      repo = new LocationRepository(pool);
      const result = await repo.findById('missing');
      expect(result).toBeNull();
    });
  });

  describe('findByName()', () => {
    it('returns location by normalised name', async () => {
      const result = await repo.findByName('indiranagar');
      expect(result?.name_normalized).toBe('indiranagar');
    });

    it('returns null when not found', async () => {
      pool = makePool([]);
      repo = new LocationRepository(pool);
      expect(await repo.findByName('nowhere')).toBeNull();
    });
  });

  describe('findAll()', () => {
    it('returns all locations', async () => {
      pool = makePool([LOC, { ...LOC, id: 'loc-2', name_normalized: 'koramangala' }]);
      repo = new LocationRepository(pool);
      const results = await repo.findAll();
      expect(results).toHaveLength(2);
    });
  });

  describe('search()', () => {
    it('passes the query to the trigram similarity search', async () => {
      await repo.search('indiranagar');
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('similarity'),
        ['indiranagar', 20],
      );
    });
  });
});
