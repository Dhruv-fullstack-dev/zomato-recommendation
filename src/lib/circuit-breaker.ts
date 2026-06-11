/**
 * Circuit breaker for protecting calls to external services.
 *
 * State machine:
 *   CLOSED   — normal operation; failures are counted
 *   OPEN     — requests rejected immediately after failureThreshold consecutive failures
 *   HALF_OPEN— one test request is allowed through after openTimeoutMs elapses
 *
 * The breaker resets (HALF_OPEN → CLOSED) after halfOpenSuccessThreshold
 * consecutive successes, and trips back to OPEN on any failure in HALF_OPEN.
 *
 * Usage:
 *   const breaker = new CircuitBreaker({ name: 'gemini', failureThreshold: 5 });
 *   const result = await breaker.call(() => fetch(...));
 */

import { CIRCUIT_BREAKER_CONFIG } from '@/config/app.config';

// ── Types ──────────────────────────────────────────────────────────────────

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerOptions {
  name: string;
  failureThreshold?: number;
  openTimeoutMs?: number;
  halfOpenSuccessThreshold?: number;
}

export interface CircuitBreakerStats {
  state: CircuitState;
  failures: number;
  successes: number;
  lastFailureTime: number | null;
}

// ── CircuitBreaker class ───────────────────────────────────────────────────

export class CircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private failures = 0;
  private halfOpenSuccesses = 0;
  private lastFailureTime: number | null = null;

  private readonly name: string;
  private readonly failureThreshold: number;
  private readonly openTimeoutMs: number;
  private readonly halfOpenSuccessThreshold: number;

  constructor(options: CircuitBreakerOptions) {
    this.name = options.name;
    this.failureThreshold = options.failureThreshold ?? CIRCUIT_BREAKER_CONFIG.failureThreshold;
    this.openTimeoutMs = options.openTimeoutMs ?? CIRCUIT_BREAKER_CONFIG.openTimeoutMs;
    this.halfOpenSuccessThreshold =
      options.halfOpenSuccessThreshold ?? CIRCUIT_BREAKER_CONFIG.halfOpenSuccessThreshold;
  }

  /**
   * Executes `fn` through the circuit breaker.
   * Throws `CircuitOpenError` when the breaker is OPEN.
   * Rethrows the underlying error when `fn` itself throws.
   */
  async call<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (this.shouldAttemptReset()) {
        this.transitionTo('HALF_OPEN');
      } else {
        throw new CircuitOpenError(this.name);
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      this.onFailure();
      throw err;
    }
  }

  /** Returns a snapshot of the current breaker state. */
  getStats(): CircuitBreakerStats {
    return {
      state: this.state,
      failures: this.failures,
      successes: this.halfOpenSuccesses,
      lastFailureTime: this.lastFailureTime,
    };
  }

  /** Manually reset the breaker to CLOSED. Useful in tests. */
  reset(): void {
    this.state = 'CLOSED';
    this.failures = 0;
    this.halfOpenSuccesses = 0;
    this.lastFailureTime = null;
  }

  private onSuccess(): void {
    if (this.state === 'HALF_OPEN') {
      this.halfOpenSuccesses++;
      if (this.halfOpenSuccesses >= this.halfOpenSuccessThreshold) {
        this.reset();
      }
    } else {
      this.failures = 0;
    }
  }

  private onFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();

    if (this.state === 'HALF_OPEN' || this.failures >= this.failureThreshold) {
      this.transitionTo('OPEN');
    }
  }

  private transitionTo(next: CircuitState): void {
    this.state = next;
    if (next === 'HALF_OPEN') {
      this.halfOpenSuccesses = 0;
    }
  }

  private shouldAttemptReset(): boolean {
    if (this.lastFailureTime === null) return false;
    return Date.now() - this.lastFailureTime >= this.openTimeoutMs;
  }
}

// ── CircuitOpenError ───────────────────────────────────────────────────────

export class CircuitOpenError extends Error {
  constructor(serviceName: string) {
    super(`Circuit breaker OPEN for service "${serviceName}" — request rejected`);
    this.name = 'CircuitOpenError';
  }
}
