import { beforeEach, describe, expect, it } from 'vitest';

import { InMemoryCache } from '@/services/ai/cache';

interface TestEntry { value: string }

describe('InMemoryCache — TTL semantics', () => {
  let cache: InMemoryCache<TestEntry>;

  beforeEach(() => {
    cache = new InMemoryCache<TestEntry>(1000);
  });

  it('returns null for a missing key', () => {
    expect(cache.get('missing')).toBeNull();
  });

  it('returns the stored value on a cache hit', () => {
    cache.set('a', { value: 'hello' });
    expect(cache.get('a')).toEqual({ value: 'hello' });
  });

  it('returns null for an expired entry', () => {
    const tinyTtl = new InMemoryCache<TestEntry>(1); // 1 ms TTL
    tinyTtl.set('x', { value: 'temp' });
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        expect(tinyTtl.get('x')).toBeNull();
        resolve();
      }, 10);
    });
  });

  it('delete removes a single key', () => {
    cache.set('k1', { value: '1' });
    cache.set('k2', { value: '2' });
    cache.delete('k1');
    expect(cache.get('k1')).toBeNull();
    expect(cache.get('k2')).toEqual({ value: '2' });
  });

  it('clear removes all entries', () => {
    cache.set('a', { value: '1' });
    cache.set('b', { value: '2' });
    cache.clear();
    expect(cache.size).toBe(0);
  });

  it('size returns only live entries', () => {
    cache.set('live', { value: 'ok' });
    expect(cache.size).toBe(1);
  });

  it('size returns 0 after all entries expire', () => {
    const tinyTtl = new InMemoryCache<TestEntry>(1);
    tinyTtl.set('x', { value: 'temp' });
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        expect(tinyTtl.size).toBe(0);
        resolve();
      }, 10);
    });
  });

  it('overwriting a key updates the value', () => {
    cache.set('key', { value: 'first' });
    cache.set('key', { value: 'second' });
    expect(cache.get('key')).toEqual({ value: 'second' });
  });
});

describe('InMemoryCache — concurrent access', () => {
  it('handles many simultaneous writes without corruption', async () => {
    const cache = new InMemoryCache<{ n: number }>(5000);
    const writes = Array.from({ length: 100 }, (_, i) =>
      Promise.resolve(cache.set(`key-${i}`, { n: i })),
    );
    await Promise.all(writes);
    expect(cache.size).toBe(100);
    for (let i = 0; i < 100; i++) {
      expect(cache.get(`key-${i}`)).toEqual({ n: i });
    }
  });

  it('handles many simultaneous reads without data races', async () => {
    const cache = new InMemoryCache<{ n: number }>(5000);
    cache.set('shared', { n: 42 });
    const reads = Array.from({ length: 50 }, () =>
      Promise.resolve(cache.get('shared')),
    );
    const results = await Promise.all(reads);
    expect(results.every((r) => r?.n === 42)).toBe(true);
  });
});
