import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/recommendations/route';

// Mock database connection so no real pool is created
vi.mock('@/database/connection', () => ({
  getPool: vi.fn().mockReturnValue({}),
}));

// Mock RecommendationService so tests don't need a real DB
vi.mock('@/services/recommendation/recommendation.service', () => ({
  RecommendationService: vi.fn().mockImplementation(() => ({
    getRecommendations: vi.fn().mockResolvedValue({
      recommendations: [],
      totalMatches: 0,
      generatedAt: '2026-06-05T00:00:00.000Z',
      aiGenerated: false,
      message: 'No matching restaurants found',
    }),
  })),
}));

// ── helpers ──────────────────────────────────────────────────────────────────

function makeRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost:3000/api/recommendations', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('POST /api/recommendations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 200 with valid request body', async () => {
    const response = await POST(makeRequest({ location: 'Koramangala', minRating: 4.0 }));
    expect(response.status).toBe(200);
  });

  it('returns success:true on 200 response', async () => {
    const response = await POST(makeRequest({ location: 'Koramangala', minRating: 4.0 }));
    const body = await response.json() as { success: boolean };
    expect(body.success).toBe(true);
  });

  it('returns the recommendation payload in data field', async () => {
    const response = await POST(makeRequest({ location: 'Koramangala', minRating: 4.0 }));
    const body = await response.json() as { data: { aiGenerated: boolean; recommendations: unknown[] } };
    expect(body.data.aiGenerated).toBe(false);
    expect(Array.isArray(body.data.recommendations)).toBe(true);
  });

  it('returns 400 for invalid JSON body', async () => {
    const request = new NextRequest('http://localhost:3000/api/recommendations', {
      method: 'POST',
      body: 'not-json',
      headers: { 'Content-Type': 'application/json' },
    });
    const response = await POST(request);
    expect(response.status).toBe(400);
  });

  it('returns INVALID_JSON error code for malformed body', async () => {
    const request = new NextRequest('http://localhost:3000/api/recommendations', {
      method: 'POST',
      body: '{ bad json',
      headers: { 'Content-Type': 'application/json' },
    });
    const response = await POST(request);
    const body = await response.json() as { error: { code: string } };
    expect(body.error.code).toBe('INVALID_JSON');
  });

  it('returns 400 when location is missing', async () => {
    const response = await POST(makeRequest({ minRating: 4.0 }));
    expect(response.status).toBe(400);
  });

  it('returns 400 when minRating is missing', async () => {
    const response = await POST(makeRequest({ location: 'Koramangala' }));
    expect(response.status).toBe(400);
  });

  it('returns VALIDATION_ERROR code for missing fields', async () => {
    const response = await POST(makeRequest({ location: 'Koramangala' }));
    const body = await response.json() as { error: { code: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 when priceMin exceeds priceMax', async () => {
    const response = await POST(
      makeRequest({ location: 'Koramangala', minRating: 4.0, priceMin: 1000, priceMax: 500 }),
    );
    expect(response.status).toBe(400);
  });

  it('returns 400 when minRating exceeds 5', async () => {
    const response = await POST(makeRequest({ location: 'Koramangala', minRating: 6 }));
    expect(response.status).toBe(400);
  });

  it('returns 200 with optional fields included', async () => {
    const response = await POST(
      makeRequest({
        location: 'Koramangala',
        minRating: 4.0,
        cuisine: 'North Indian',
        priceMin: 200,
        priceMax: 800,
        limit: 5,
      }),
    );
    expect(response.status).toBe(200);
  });

  it('includes empty-state message when no recommendations', async () => {
    const response = await POST(makeRequest({ location: 'Koramangala', minRating: 4.0 }));
    const body = await response.json() as { data: { message?: string } };
    expect(body.data.message).toBe('No matching restaurants found');
  });
});
