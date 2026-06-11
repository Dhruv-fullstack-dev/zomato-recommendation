'use client';

import { useMutation } from '@tanstack/react-query';

import { apiClient } from '@/lib/api-client';
import type { RecommendationResponse } from '@/services/recommendation/types';
import type { RecommendationRequestInput } from '@/validators/recommendation.validator';

export interface UseRecommendationsResult {
  data: RecommendationResponse | undefined;
  isPending: boolean;
  isError: boolean;
  error: Error | null;
  submit: (req: RecommendationRequestInput) => void;
  reset: () => void;
}

export function useRecommendations(): UseRecommendationsResult {
  const mutation = useMutation({
    mutationFn: (req: RecommendationRequestInput) => apiClient.getRecommendations(req),
  });

  return {
    data: mutation.data,
    isPending: mutation.isPending,
    isError: mutation.isError,
    error: mutation.error,
    submit: mutation.mutate,
    reset: mutation.reset,
  };
}
