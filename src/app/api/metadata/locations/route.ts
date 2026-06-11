/**
 * GET /api/metadata/locations
 *
 * Returns a paginated list of all known restaurant locations.
 * Supports optional fuzzy search via the `search` query parameter.
 *
 * Query parameters:
 *   page      — page number (default: 1)
 *   pageSize  — results per page (default: 20, max: 100)
 *   search    — optional text to filter locations by name
 */

import { type NextRequest, NextResponse } from 'next/server';

import { getPool } from '@/database/connection';
import type { LocationRow } from '@/database/schemas';
import { logRequest } from '@/middleware/logger';
import { createRateLimiter } from '@/middleware/rate-limit';
import { generateRequestId, getClientIp } from '@/middleware/request-id';
import { LocationRepository } from '@/repositories/location.repository';
import { InMemoryCache } from '@/services/ai/cache';
import { createErrorResponse, createPaginationMeta, createSuccessResponse } from '@/types/api';
import type { PaginatedData, SuccessResponse } from '@/types/api';
import { MetadataQuerySchema } from '@/validators/metadata.validator';

interface LocationItem {
  id: string;
  name: string;
  city: string;
}

const _cache = new InMemoryCache<SuccessResponse<PaginatedData<LocationItem>>>(5 * 60 * 1000);
const _rateLimiter = createRateLimiter();

export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestId = generateRequestId();
  const startTime = Date.now();

  const ip = getClientIp(request);
  if (!_rateLimiter.check(ip)) {
    const res = NextResponse.json(
      createErrorResponse('RATE_LIMIT_EXCEEDED', 'Too many requests. Try again in 1 minute.'),
      { status: 429 },
    );
    res.headers.set('X-Request-Id', requestId);
    res.headers.set('Retry-After', '60');
    return res;
  }

  const searchParams = request.nextUrl.searchParams;
  const queryResult = MetadataQuerySchema.safeParse({
    page: searchParams.get('page') ?? undefined,
    pageSize: searchParams.get('pageSize') ?? undefined,
    search: searchParams.get('search') ?? undefined,
  });

  if (!queryResult.success) {
    const details = queryResult.error.issues.map((i) => ({
      field: i.path.join('.') || 'root',
      message: i.message,
    }));
    const res = NextResponse.json(
      createErrorResponse('VALIDATION_ERROR', 'Invalid query parameters', details),
      { status: 400 },
    );
    res.headers.set('X-Request-Id', requestId);
    return res;
  }

  const { page, pageSize, search } = queryResult.data;
  const cacheKey = `locations:${page}:${pageSize}:${search ?? ''}`;

  const cached = _cache.get(cacheKey);
  if (cached) {
    logRequest(requestId, 'GET', '/api/metadata/locations', 200, Date.now() - startTime);
    const res = NextResponse.json(cached, { status: 200 });
    res.headers.set('X-Request-Id', requestId);
    return res;
  }

  try {
    const pool = getPool();
    const repo = new LocationRepository(pool);

    let rows: LocationRow[];
    if (search) {
      rows = await repo.search(search, 100);
    } else {
      rows = await repo.findAll();
    }

    const totalItems = rows.length;
    const offset = (page - 1) * pageSize;
    const items = rows.slice(offset, offset + pageSize).map((l) => ({
      id: l.id,
      name: l.display_name,
      city: l.city,
    }));

    const result = createSuccessResponse({
      items,
      pagination: createPaginationMeta(page, pageSize, totalItems),
    });

    _cache.set(cacheKey, result);

    logRequest(requestId, 'GET', '/api/metadata/locations', 200, Date.now() - startTime);
    const res = NextResponse.json(result, { status: 200 });
    res.headers.set('X-Request-Id', requestId);
    return res;
  } catch {
    logRequest(requestId, 'GET', '/api/metadata/locations', 500, Date.now() - startTime);
    const res = NextResponse.json(
      createErrorResponse('INTERNAL_ERROR', 'Failed to fetch locations'),
      { status: 500 },
    );
    res.headers.set('X-Request-Id', requestId);
    return res;
  }
}
