import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InMemoryCache } from '@/services/ai/cache';

describe('InMemoryCache', () => {
  let cache: InMemoryCache<string>;

  beforeEach(() => {
    cache = new InMemoryCache<string>(1000); // 1 second TTL
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns null for a key that was never set', () => {
    expect(cache.get('missing')).toBeNull();
  });

  it('returns the stored value immediately after set', () => {
    cache.set('key', 'value');
    expect(cache.get('key')).toBe('value');
  });

  it('returns null after the TTL has elapsed', () => {
    cache.set('key', 'value');
    vi.advanceTimersByTime(1001);
    expect(cache.get('key')).toBeNull();
  });

  it('returns the value if accessed before TTL expires', () => {
    cache.set('key', 'value');
    vi.advanceTimersByTime(999);
    expect(cache.get('key')).toBe('value');
  });

  it('delete() removes the entry', () => {
    cache.set('key', 'value');
    cache.delete('key');
    expect(cache.get('key')).toBeNull();
  });

  it('clear() removes all entries', () => {
    cache.set('a', 'val-a');
    cache.set('b', 'val-b');
    cache.clear();
    expect(cache.get('a')).toBeNull();
    expect(cache.get('b')).toBeNull();
  });

  it('size reflects non-expired entries', () => {
    cache.set('a', 'val-a');
    cache.set('b', 'val-b');
    expect(cache.size).toBe(2);
  });

  it('size excludes expired entries', () => {
    cache.set('a', 'val-a');
    vi.advanceTimersByTime(1001);
    cache.set('b', 'val-b');
    expect(cache.size).toBe(1);
  });

  it('overwrites an existing key with a fresh TTL', () => {
    cache.set('key', 'first');
    vi.advanceTimersByTime(800);
    cache.set('key', 'second');
    vi.advanceTimersByTime(800); // 1600ms total — original TTL expired, new one hasn't
    expect(cache.get('key')).toBe('second');
  });

  it('stores complex objects', () => {
    const complexCache = new InMemoryCache<{ count: number; items: string[] }>(5000);
    complexCache.set('k', { count: 2, items: ['a', 'b'] });
    const val = complexCache.get('k');
    expect(val?.count).toBe(2);
    expect(val?.items).toEqual(['a', 'b']);
  });
});
