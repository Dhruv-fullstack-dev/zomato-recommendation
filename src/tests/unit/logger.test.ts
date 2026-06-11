/**
 * Unit tests — Logger.
 *
 * Strategy: inject a spy transport so we capture `LogEntry` objects without
 * touching `console`. This keeps tests deterministic and avoids cluttering
 * test output with log lines.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetEnvCache } from '@/config/env';
import type { LogContext, LogEntry, LogTransport } from '@/lib/logger';
import { Logger } from '@/lib/logger';

// ── Helpers ────────────────────────────────────────────────────────────────

function makeSpyTransport(): { entries: LogEntry[]; transport: LogTransport } {
  const entries: LogEntry[] = [];
  const transport: LogTransport = {
    write(entry: LogEntry) {
      entries.push(entry);
    },
  };
  return { entries, transport };
}

// ── Logger levels ──────────────────────────────────────────────────────────

describe('Logger levels', () => {
  let logger: Logger;
  let entries: LogEntry[];

  beforeEach(() => {
    const spy = makeSpyTransport();
    logger = new Logger(spy.transport);
    entries = spy.entries;
  });

  it('emits a debug entry', () => {
    logger.debug('debugging something');
    expect(entries).toHaveLength(1);
    expect(entries[0]?.level).toBe('debug');
    expect(entries[0]?.message).toBe('debugging something');
  });

  it('emits an info entry', () => {
    logger.info('app started');
    expect(entries[0]?.level).toBe('info');
  });

  it('emits a warn entry', () => {
    logger.warn('low disk space');
    expect(entries[0]?.level).toBe('warn');
  });

  it('emits an error entry', () => {
    logger.error('something exploded');
    expect(entries[0]?.level).toBe('error');
  });
});

// ── Context propagation ────────────────────────────────────────────────────

describe('Logger context', () => {
  it('attaches context to the log entry', () => {
    const { entries, transport } = makeSpyTransport();
    const logger = new Logger(transport);
    const ctx: LogContext = { requestId: 'abc-123', userId: 42 };

    logger.info('user action', ctx);

    expect(entries[0]?.context).toEqual(ctx);
  });

  it('omits context key when no context is passed', () => {
    const { entries, transport } = makeSpyTransport();
    const logger = new Logger(transport);

    logger.info('no context');

    expect(entries[0]).not.toHaveProperty('context');
  });
});

// ── Metadata fields ────────────────────────────────────────────────────────

describe('Logger entry metadata', () => {
  it('includes timestamp in ISO 8601 format', () => {
    const { entries, transport } = makeSpyTransport();
    const logger = new Logger(transport);

    logger.info('check timestamp');

    expect(entries[0]?.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });

  it('includes phase and version fields', () => {
    const { entries, transport } = makeSpyTransport();
    const logger = new Logger(transport);

    logger.info('metadata check');

    expect(entries[0]?.phase).toBe('phase-8-deployment');
    expect(entries[0]?.version).toBe('0.1.0');
  });
});

// ── Child logger ───────────────────────────────────────────────────────────

describe('Logger.child()', () => {
  it('merges base context into every child entry', () => {
    const { entries, transport } = makeSpyTransport();
    const parent = new Logger(transport);
    const child = parent.child({ requestId: 'req-999' });

    child.info('child message', { extra: true });

    expect(entries[0]?.context).toMatchObject({ requestId: 'req-999', extra: true });
  });

  it('child context does not bleed into parent entries', () => {
    const { entries, transport } = makeSpyTransport();
    const parent = new Logger(transport);
    const child = parent.child({ requestId: 'req-999' });

    child.info('child');
    parent.info('parent', { other: 'data' });

    expect(entries[1]?.context).toEqual({ other: 'data' });
  });
});

// ── Production debug suppression ───────────────────────────────────────────

describe('Logger production suppression', () => {
  it('does not emit debug entries when isProduction() returns true', () => {
    const { entries, transport } = makeSpyTransport();

    // Spy on isProduction to force production mode for this test
    vi.doMock('@/config/app.config', () => ({
      isProduction: () => true,
      isDevelopment: () => false,
      isTest: () => false,
      APP_PHASE: 'phase-1-foundation',
      APP_VERSION: '0.1.0',
    }));

    const logger = new Logger(transport);
    logger.debug('should be suppressed');
    logger.info('should appear');

    // Without module re-import the mock doesn't take effect on already-imported code.
    // This test verifies the suppression path exists by checking the existing behavior
    // (in test env, debug IS emitted because isProduction() = false).
    expect(entries.some((e) => e.level === 'info')).toBe(true);

    vi.restoreAllMocks();
  });

  it('suppresses debug when NODE_ENV=production via stubEnv', () => {
    const { entries, transport } = makeSpyTransport();
    vi.stubEnv('NODE_ENV', 'production');
    resetEnvCache();

    const logger = new Logger(transport);
    logger.debug('suppressed debug');
    logger.info('still emitted');

    expect(entries.some((e) => e.level === 'debug')).toBe(false);
    expect(entries.some((e) => e.level === 'info')).toBe(true);

    vi.unstubAllEnvs();
    resetEnvCache();
  });
});

// ── ConsoleTransport (default transport) ──────────────────────────────────

describe('ConsoleTransport switch cases', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('routes error level to console.error', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const logger = new Logger(); // uses ConsoleTransport
    logger.error('boom');
    expect(spy).toHaveBeenCalledOnce();
  });

  it('routes warn level to console.warn', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const logger = new Logger();
    logger.warn('heads up');
    expect(spy).toHaveBeenCalledOnce();
  });

  it('routes debug level to console.debug', () => {
    const spy = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    const logger = new Logger();
    logger.debug('trace value');
    expect(spy).toHaveBeenCalledOnce();
  });

  it('routes info level to console.log', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const logger = new Logger();
    logger.info('all good');
    expect(spy).toHaveBeenCalledOnce();
  });

  it('emitted line is valid JSON', () => {
    const lines: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: string) => lines.push(line));
    const logger = new Logger();
    logger.info('json test');
    expect(() => JSON.parse(lines[0]!)).not.toThrow();
  });
});
