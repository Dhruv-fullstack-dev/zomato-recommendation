'use client';

import { useQuery } from '@tanstack/react-query';

import { apiClient, type LocationItem } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

export function useLocations(search: string) {
  return useQuery({
    queryKey: queryKeys.locations.search(search),
    queryFn: () => apiClient.getLocations({ search, pageSize: 10 }),
    enabled: search.length >= 2,
    staleTime: 30_000,
    select: (data): LocationItem[] => data.items,
  });
}
