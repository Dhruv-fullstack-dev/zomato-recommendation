import { API_CONFIG } from '@/config/app.config';

interface RateLimitEntry {
  count: number;
  windowStart: number;
}

export class RateLimiter {
  private readonly store = new Map<string, RateLimitEntry>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
  ) {}

  check(ip: string): boolean {
    const now = Date.now();
    const entry = this.store.get(ip);

    if (!entry || now - entry.windowStart > this.windowMs) {
      this.store.set(ip, { count: 1, windowStart: now });
      return true;
    }

    if (entry.count >= this.maxRequests) {
      return false;
    }

    entry.count += 1;
    return true;
  }

  reset(ip?: string): void {
    if (ip !== undefined) {
      this.store.delete(ip);
    } else {
      this.store.clear();
    }
  }
}

export function createRateLimiter(): RateLimiter {
  return new RateLimiter(API_CONFIG.rateLimitPerMinute, 60_000);
}
