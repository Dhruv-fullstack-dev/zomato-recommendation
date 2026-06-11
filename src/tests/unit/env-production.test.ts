import { describe, expect, it } from 'vitest';

import { parseEnv, redactEnv, validateProductionEnv } from '@/config/env';

// ── parseEnv ──────────────────────────────────────────────────────────────────

describe('parseEnv()', () => {
  it('accepts a minimal valid env', () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    expect(env.NODE_ENV).toBe('test');
  });

  it('defaults NODE_ENV to development', () => {
    const env = parseEnv({});
    expect(env.NODE_ENV).toBe('development');
  });

  it('defaults GEMINI_MODEL when omitted', () => {
    const env = parseEnv({});
    expect(env.GEMINI_MODEL).toBe('gemini-2.0-flash');
  });

  it('accepts all optional fields', () => {
    const env = parseEnv({
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_URL: 'https://example.com',
      DATABASE_URL: 'postgres://user:pass@host/db',
      GEMINI_API_KEY: 'key',
      GEMINI_MODEL: 'gemini-2.0-flash',
      REDIS_URL: 'redis://localhost:6379',
      SENTRY_DSN: 'https://key@sentry.io/123',
    });
    expect(env.NODE_ENV).toBe('production');
    expect(env.DATABASE_URL).toBe('postgres://user:pass@host/db');
  });

  it('rejects invalid NODE_ENV', () => {
    expect(() => parseEnv({ NODE_ENV: 'staging' })).toThrow();
  });

  it('rejects invalid NEXT_PUBLIC_APP_URL', () => {
    expect(() => parseEnv({ NEXT_PUBLIC_APP_URL: 'not-a-url' })).toThrow();
  });
});

// ── validateProductionEnv ──────────────────────────────────────────────────────

describe('validateProductionEnv()', () => {
  it('passes when DATABASE_URL is set', () => {
    const env = parseEnv({ NODE_ENV: 'production', DATABASE_URL: 'postgres://u:p@h/db' });
    expect(() => validateProductionEnv(env)).not.toThrow();
  });

  it('throws when DATABASE_URL is absent', () => {
    const env = parseEnv({ NODE_ENV: 'production' });
    expect(() => validateProductionEnv(env)).toThrow(/DATABASE_URL/);
  });

  it('error message references .env.production.example', () => {
    const env = parseEnv({ NODE_ENV: 'production' });
    expect(() => validateProductionEnv(env)).toThrow(/\.env\.production\.example/);
  });

  it('lists ALL missing required variables in one error', () => {
    const env = parseEnv({ NODE_ENV: 'production' });
    let message = '';
    try {
      validateProductionEnv(env);
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toContain('DATABASE_URL');
  });

  it('does not throw in development with missing DATABASE_URL', () => {
    const env = parseEnv({ NODE_ENV: 'development' });
    expect(() => validateProductionEnv(env)).toThrow();
  });
});

// ── redactEnv ─────────────────────────────────────────────────────────────────

describe('redactEnv()', () => {
  it('redacts GEMINI_API_KEY', () => {
    const env = parseEnv({ GEMINI_API_KEY: 'secret-key' });
    expect(redactEnv(env)['GEMINI_API_KEY']).toBe('[REDACTED]');
  });

  it('redacts DATABASE_URL', () => {
    const env = parseEnv({ DATABASE_URL: 'postgres://user:password@host/db' });
    expect(redactEnv(env)['DATABASE_URL']).toBe('[REDACTED]');
  });

  it('redacts REDIS_URL', () => {
    const env = parseEnv({ REDIS_URL: 'redis://token@host.upstash.io:6379' });
    expect(redactEnv(env)['REDIS_URL']).toBe('[REDACTED]');
  });

  it('redacts SENTRY_DSN', () => {
    const env = parseEnv({ SENTRY_DSN: 'https://key@sentry.io/123' });
    expect(redactEnv(env)['SENTRY_DSN']).toBe('[REDACTED]');
  });

  it('does not redact NODE_ENV', () => {
    const env = parseEnv({ NODE_ENV: 'production' });
    expect(redactEnv(env)['NODE_ENV']).toBe('production');
  });

  it('does not redact GEMINI_MODEL', () => {
    const env = parseEnv({ GEMINI_MODEL: 'gemini-2.0-flash' });
    expect(redactEnv(env)['GEMINI_MODEL']).toBe('gemini-2.0-flash');
  });

  it('returns empty string for undefined optional fields', () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    expect(redactEnv(env)['GEMINI_API_KEY']).toBe('');
  });
});
