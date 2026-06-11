import { vi } from 'vitest';

import type { LocationRow, RestaurantRow } from '@/database/schemas';
import type { CuisineRepository } from '@/repositories/cuisine.repository';
import type { LocationRepository } from '@/repositories/location.repository';
import type { RestaurantRepository } from '@/repositories/restaurant.repository';

export function makeLocationRepoMock(
  location: LocationRow | null,
  overrides: Partial<LocationRepository> = {},
) {
  return {
    findByName: vi.fn().mockResolvedValue(location),
    findAll: vi.fn().mockResolvedValue(location ? [location] : []),
    search: vi.fn().mockResolvedValue(location ? [location] : []),
    findOrCreate: vi.fn().mockResolvedValue(location),
    findById: vi.fn().mockResolvedValue(location),
    create: vi.fn().mockResolvedValue(location),
    ...overrides,
  } as unknown as LocationRepository;
}

export function makeRestaurantRepoMock(
  rows: RestaurantRow[],
  overrides: Partial<RestaurantRepository> = {},
) {
  return {
    filter: vi.fn().mockResolvedValue(rows),
    findById: vi.fn().mockResolvedValue(rows[0] ?? null),
    create: vi.fn().mockResolvedValue(rows[0] ?? null),
    search: vi.fn().mockResolvedValue(rows),
    count: vi.fn().mockResolvedValue(rows.length),
    ...overrides,
  } as unknown as RestaurantRepository;
}

export function makeCuisineRepoMock(
  cuisineMap: Map<string, string[]> = new Map(),
  overrides: Partial<CuisineRepository> = {},
) {
  return {
    findByName: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    findByRestaurantIds: vi.fn().mockResolvedValue(cuisineMap),
    findByRestaurantId: vi.fn().mockResolvedValue([]),
    findOrCreate: vi.fn(),
    findById: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    attachToRestaurant: vi.fn(),
    attachManyToRestaurant: vi.fn(),
    ...overrides,
  } as unknown as CuisineRepository;
}
