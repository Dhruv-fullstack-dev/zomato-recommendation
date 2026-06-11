import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { generateRequestId, getClientIp } from '@/middleware/request-id';

describe('generateRequestId', () => {
  it('returns a string prefixed with req_', () => {
    expect(generateRequestId()).toMatch(/^req_/);
  });

  it('returns a string with 32 hex chars after the prefix', () => {
    expect(generateRequestId()).toMatch(/^req_[a-f0-9]{32}$/);
  });

  it('returns a unique value on each call', () => {
    const ids = new Set(Array.from({ length: 10 }, () => generateRequestId()));
    expect(ids.size).toBe(10);
  });
});

describe('getClientIp', () => {
  function makeRequest(headers: Record<string, string>): NextRequest {
    return new NextRequest('http://localhost/test', { headers });
  }

  it('returns the first value from X-Forwarded-For', () => {
    const req = makeRequest({ 'x-forwarded-for': '203.0.113.1, 10.0.0.1' });
    expect(getClientIp(req)).toBe('203.0.113.1');
  });

  it('returns X-Real-IP when X-Forwarded-For is absent', () => {
    const req = makeRequest({ 'x-real-ip': '203.0.113.2' });
    expect(getClientIp(req)).toBe('203.0.113.2');
  });

  it('returns "unknown" when no IP headers are present', () => {
    const req = makeRequest({});
    expect(getClientIp(req)).toBe('unknown');
  });

  it('prefers X-Forwarded-For over X-Real-IP', () => {
    const req = makeRequest({
      'x-forwarded-for': '1.1.1.1',
      'x-real-ip': '2.2.2.2',
    });
    expect(getClientIp(req)).toBe('1.1.1.1');
  });
});
