import type { LocationRow } from '@/database/schemas';

export const LOCATION_KORAMANGALA: LocationRow = {
  id: 'loc-1',
  name_normalized: 'koramangala',
  display_name: 'Koramangala',
  city: 'Bangalore',
  created_at: new Date('2024-01-01'),
};

export const LOCATION_INDIRANAGAR: LocationRow = {
  id: 'loc-2',
  name_normalized: 'indiranagar',
  display_name: 'Indiranagar',
  city: 'Bangalore',
  created_at: new Date('2024-01-01'),
};

export const ALL_LOCATIONS: LocationRow[] = [LOCATION_KORAMANGALA, LOCATION_INDIRANAGAR];
