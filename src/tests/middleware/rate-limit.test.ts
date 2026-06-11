import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RateLimiter } from '@/middleware/rate-limit';

describe('RateLimiter', () => {
  let limiter: RateLimiter;

  beforeEach(() => {
    vi.useFakeTimers();
    limiter = new RateLimiter(3, 60_000); // 3 req / 60 s for easier testing
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows the first request from an IP', () => {
    expect(limiter.check('1.2.3.4')).toBe(true);
  });

  it('allows requests up to the limit', () => {
    expect(limiter.check('1.2.3.4')).toBe(true);
    expect(limiter.check('1.2.3.4')).toBe(true);
    expect(limiter.check('1.2.3.4')).toBe(true);
  });

  it('blocks the request that exceeds the limit', () => {
    limiter.check('1.2.3.4');
    limiter.check('1.2.3.4');
    limiter.check('1.2.3.4');
    expect(limiter.check('1.2.3.4')).toBe(false);
  });

  it('tracks different IPs independently', () => {
    limiter.check('1.2.3.4');
    limiter.check('1.2.3.4');
    limiter.check('1.2.3.4');
    // 1.2.3.4 is at limit; 5.6.7.8 has not been seen yet
    expect(limiter.check('5.6.7.8')).toBe(true);
  });

  it('resets the window after windowMs elapses', () => {
    limiter.check('1.2.3.4');
    limiter.check('1.2.3.4');
    limiter.check('1.2.3.4');
    expect(limiter.check('1.2.3.4')).toBe(false);

    vi.advanceTimersByTime(60_001);
    expect(limiter.check('1.2.3.4')).toBe(true);
  });

  it('reset(ip) clears the counter for that IP only', () => {
    limiter.check('1.2.3.4');
    limiter.check('1.2.3.4');
    limiter.check('1.2.3.4');
    limiter.check('9.9.9.9');

    limiter.reset('1.2.3.4');

    expect(limiter.check('1.2.3.4')).toBe(true);
    // 9.9.9.9 was at count=1, reset only cleared 1.2.3.4
    expect(limiter.check('9.9.9.9')).toBe(true);
  });

  it('reset() with no argument clears all IPs', () => {
    limiter.check('1.2.3.4');
    limiter.check('1.2.3.4');
    limiter.check('1.2.3.4');

    limiter.reset();

    expect(limiter.check('1.2.3.4')).toBe(true);
  });

  it('allows exactly maxRequests per window, not one more', () => {
    const results = Array.from({ length: 4 }, () => limiter.check('10.0.0.1'));
    expect(results).toEqual([true, true, true, false]);
  });
});
