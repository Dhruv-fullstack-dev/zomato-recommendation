'use client';

import { useQuery } from '@tanstack/react-query';

import { apiClient, type CuisineItem } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

export function useCuisines() {
  return useQuery({
    queryKey: queryKeys.cuisines.all,
    queryFn: () => apiClient.getCuisines({ pageSize: 100 }),
    staleTime: 5 * 60 * 1000,
    select: (data): CuisineItem[] => data.items,
  });
}
