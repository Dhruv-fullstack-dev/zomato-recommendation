import type { RecommendationRequestInput } from '@/validators/recommendation.validator';

export const queryKeys = {
  locations: {
    all: ['locations'] as const,
    search: (q: string) => ['locations', 'search', q] as const,
    list: (params: { search?: string; page?: number; pageSize?: number }) =>
      ['locations', 'list', params] as const,
  },
  cuisines: {
    all: ['cuisines'] as const,
    search: (q: string) => ['cuisines', 'search', q] as const,
    list: (params: { search?: string; page?: number; pageSize?: number }) =>
      ['cuisines', 'list', params] as const,
  },
  recommendations: {
    all: ['recommendations'] as const,
    byRequest: (req: RecommendationRequestInput) => ['recommendations', req] as const,
  },
};
