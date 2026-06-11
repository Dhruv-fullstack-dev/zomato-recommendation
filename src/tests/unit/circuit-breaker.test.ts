import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CircuitBreaker, CircuitOpenError } from '@/lib/circuit-breaker';

function makeBreaker(options: Partial<ConstructorParameters<typeof CircuitBreaker>[0]> = {}) {
  return new CircuitBreaker({
    name: 'test-service',
    failureThreshold: 3,
    openTimeoutMs: 100,
    halfOpenSuccessThreshold: 2,
    ...options,
  });
}

const succeed = () => Promise.resolve('ok');
const fail = () => Promise.reject(new Error('boom'));

describe('CircuitBreaker — CLOSED state', () => {
  let breaker: CircuitBreaker;

  beforeEach(() => {
    breaker = makeBreaker();
  });

  it('starts in CLOSED state', () => {
    expect(breaker.getStats().state).toBe('CLOSED');
  });

  it('passes through successful calls', async () => {
    const result = await breaker.call(succeed);
    expect(result).toBe('ok');
  });

  it('rethrows errors from the wrapped function', async () => {
    await expect(breaker.call(fail)).rejects.toThrow('boom');
  });

  it('does not open before failureThreshold is reached', async () => {
    await expect(breaker.call(fail)).rejects.toThrow();
    await expect(breaker.call(fail)).rejects.toThrow();
    expect(breaker.getStats().state).toBe('CLOSED');
  });

  it('opens after consecutive failures reach threshold', async () => {
    for (let i = 0; i < 3; i++) {
      await expect(breaker.call(fail)).rejects.toThrow();
    }
    expect(breaker.getStats().state).toBe('OPEN');
  });

  it('resets failure count on success', async () => {
    await expect(breaker.call(fail)).rejects.toThrow();
    await breaker.call(succeed);
    await expect(breaker.call(fail)).rejects.toThrow();
    await expect(breaker.call(fail)).rejects.toThrow();
    expect(breaker.getStats().state).toBe('CLOSED');
  });
});

describe('CircuitBreaker — OPEN state', () => {
  let breaker: CircuitBreaker;

  beforeEach(async () => {
    breaker = makeBreaker({ failureThreshold: 1, openTimeoutMs: 100 });
    await expect(breaker.call(fail)).rejects.toThrow();
    expect(breaker.getStats().state).toBe('OPEN');
  });

  it('throws CircuitOpenError immediately without calling fn', async () => {
    const fn = vi.fn().mockResolvedValue('ok');
    await expect(breaker.call(fn)).rejects.toBeInstanceOf(CircuitOpenError);
    expect(fn).not.toHaveBeenCalled();
  });

  it('CircuitOpenError message includes the service name', async () => {
    await expect(breaker.call(fail)).rejects.toThrow('test-service');
  });

  it('transitions to HALF_OPEN after openTimeoutMs elapses', async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 150));
    const fn = vi.fn().mockResolvedValue('ok');
    await breaker.call(fn);
    expect(fn).toHaveBeenCalledOnce();
  });
});

describe('CircuitBreaker — HALF_OPEN state', () => {
  let breaker: CircuitBreaker;

  beforeEach(async () => {
    breaker = makeBreaker({ failureThreshold: 1, openTimeoutMs: 50, halfOpenSuccessThreshold: 2 });
    await expect(breaker.call(fail)).rejects.toThrow();
    await new Promise<void>((resolve) => setTimeout(resolve, 70));
  });

  it('re-opens on any failure in HALF_OPEN', async () => {
    await expect(breaker.call(fail)).rejects.toThrow();
    expect(breaker.getStats().state).toBe('OPEN');
  });

  it('closes after halfOpenSuccessThreshold successes', async () => {
    await breaker.call(succeed);
    await breaker.call(succeed);
    expect(breaker.getStats().state).toBe('CLOSED');
  });

  it('stays HALF_OPEN with fewer than threshold successes', async () => {
    await breaker.call(succeed);
    expect(breaker.getStats().state).not.toBe('CLOSED');
  });
});

describe('CircuitBreaker — stats and reset', () => {
  it('getStats() reports failures count', async () => {
    const breaker = makeBreaker({ failureThreshold: 5 });
    await expect(breaker.call(fail)).rejects.toThrow();
    await expect(breaker.call(fail)).rejects.toThrow();
    expect(breaker.getStats().failures).toBe(2);
  });

  it('getStats() reports lastFailureTime after a failure', async () => {
    const before = Date.now();
    const breaker = makeBreaker();
    await expect(breaker.call(fail)).rejects.toThrow();
    expect(breaker.getStats().lastFailureTime).toBeGreaterThanOrEqual(before);
  });

  it('reset() returns breaker to CLOSED with zero counters', async () => {
    const breaker = makeBreaker({ failureThreshold: 1 });
    await expect(breaker.call(fail)).rejects.toThrow();
    breaker.reset();
    const stats = breaker.getStats();
    expect(stats.state).toBe('CLOSED');
    expect(stats.failures).toBe(0);
    expect(stats.lastFailureTime).toBeNull();
  });
});
