// @vitest-environment happy-dom


import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useRecommendations } from '@/hooks/use-recommendations';
import type * as ApiClientModule from '@/lib/api-client';
import { ApiError } from '@/lib/api-client';

const mockGetRecommendations = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return {
    ...actual,
    apiClient: {
      getRecommendations: mockGetRecommendations,
    },
  };
});

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: qc }, children);
  }
  return Wrapper;
}

describe('useRecommendations', () => {
  beforeEach(() => {
    mockGetRecommendations.mockReset();
  });

  it('starts with undefined data and not pending', () => {
    const { result } = renderHook(() => useRecommendations(), { wrapper: makeWrapper() });
    expect(result.current.data).toBeUndefined();
    expect(result.current.isPending).toBe(false);
    expect(result.current.isError).toBe(false);
  });

  it('sets isPending true while submitting', async () => {
    let resolve!: (v: unknown) => void;
    mockGetRecommendations.mockReturnValue(new Promise((r) => { resolve = r; }));

    const { result } = renderHook(() => useRecommendations(), { wrapper: makeWrapper() });
    result.current.submit({ location: 'Koramangala', minRating: 4 });

    await waitFor(() => expect(result.current.isPending).toBe(true));
    resolve({
      recommendations: [],
      totalMatches: 0,
      generatedAt: new Date().toISOString(),
      aiGenerated: false,
    });
  });

  it('returns data on successful response', async () => {
    const mockData = {
      recommendations: [],
      totalMatches: 0,
      generatedAt: new Date().toISOString(),
      aiGenerated: false,
    };
    mockGetRecommendations.mockResolvedValue(mockData);

    const { result } = renderHook(() => useRecommendations(), { wrapper: makeWrapper() });
    result.current.submit({ location: 'Koramangala', minRating: 4 });

    await waitFor(() => expect(result.current.data).toEqual(mockData));
    expect(result.current.isError).toBe(false);
  });

  it('sets isError on failure', async () => {
    mockGetRecommendations.mockRejectedValue(new ApiError('INTERNAL_ERROR', 'Server failed', 500));

    const { result } = renderHook(() => useRecommendations(), { wrapper: makeWrapper() });
    result.current.submit({ location: 'Koramangala', minRating: 4 });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('Server failed');
  });

  it('resets state when reset() called', async () => {
    const mockData = {
      recommendations: [],
      totalMatches: 0,
      generatedAt: new Date().toISOString(),
      aiGenerated: false,
    };
    mockGetRecommendations.mockResolvedValue(mockData);

    const { result } = renderHook(() => useRecommendations(), { wrapper: makeWrapper() });
    result.current.submit({ location: 'Koramangala', minRating: 4 });
    await waitFor(() => expect(result.current.data).toBeDefined());

    result.current.reset();
    await waitFor(() => expect(result.current.data).toBeUndefined());
  });
});
