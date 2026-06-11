import type { RecommendationResponse } from '@/services/recommendation/types';
import type { ApiResponse, PaginatedData, SuccessResponse } from '@/types/api';
import type { RecommendationRequestInput } from '@/validators/recommendation.validator';

export interface LocationItem {
  id: string;
  name: string;
  city: string;
}

export interface CuisineItem {
  id: string;
  name: string;
}

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  });

  const json = (await res.json()) as ApiResponse<T>;

  if (!json.success) {
    throw new ApiError(json.error.code, json.error.message, res.status);
  }

  return json.data;
}

export const apiClient = {
  getRecommendations(body: RecommendationRequestInput): Promise<RecommendationResponse> {
    return request<RecommendationResponse>('/api/recommendations', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  getLocations(params?: {
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<SuccessResponse<PaginatedData<LocationItem>>['data']> {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    const qs = q.toString();
    return request<PaginatedData<LocationItem>>(`/api/metadata/locations${qs ? `?${qs}` : ''}`);
  },

  getCuisines(params?: {
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<SuccessResponse<PaginatedData<CuisineItem>>['data']> {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    const qs = q.toString();
    return request<PaginatedData<CuisineItem>>(`/api/metadata/cuisines${qs ? `?${qs}` : ''}`);
  },
};
