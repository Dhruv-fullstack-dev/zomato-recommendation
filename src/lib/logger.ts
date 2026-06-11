/**
 * Structured logging abstraction.
 *
 * Wraps `console` methods with a consistent JSON structure so every log line
 * is machine-parseable from day one. An external provider (Pino, Winston,
 * Datadog, etc.) can replace the underlying transport in future phases by
 * swapping out the `LogTransport` implementation — all call sites stay the same.
 *
 * Log levels follow standard severity order:
 *   debug < info < warn < error
 *
 * In production, `debug` messages are suppressed. All other levels always emit.
 */

import { APP_PHASE, APP_VERSION, isProduction } from '@/config/app.config';

// ── Types ──────────────────────────────────────────────────────────────────

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogContext {
  [key: string]: unknown;
}

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  phase: string;
  version: string;
  context?: LogContext;
}

// ── Transport interface ────────────────────────────────────────────────────

export interface LogTransport {
  write(entry: LogEntry): void;
}

// ── Default transport: structured console output ───────────────────────────

class ConsoleTransport implements LogTransport {
  write(entry: LogEntry): void {
    const line = JSON.stringify(entry);

    switch (entry.level) {
      case 'error':
        console.error(line);
        break;
      case 'warn':
        console.warn(line);
        break;
      case 'debug':
        console.debug(line);
        break;
      default:
        console.log(line);
    }
  }
}

// ── Logger class ───────────────────────────────────────────────────────────

export class Logger {
  private readonly transport: LogTransport;

  constructor(transport: LogTransport = new ConsoleTransport()) {
    this.transport = transport;
  }

  private emit(level: LogLevel, message: string, context?: LogContext): void {
    if (level === 'debug' && isProduction()) {
      return;
    }

    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      phase: APP_PHASE,
      version: APP_VERSION,
      ...(context !== undefined && { context }),
    };

    this.transport.write(entry);
  }

  debug(message: string, context?: LogContext): void {
    this.emit('debug', message, context);
  }

  info(message: string, context?: LogContext): void {
    this.emit('info', message, context);
  }

  warn(message: string, context?: LogContext): void {
    this.emit('warn', message, context);
  }

  error(message: string, context?: LogContext): void {
    this.emit('error', message, context);
  }

  /**
   * Returns a child logger that automatically merges `baseContext` into every
   * log entry. Useful for adding a `requestId` across an entire request lifecycle.
   */
  child(baseContext: LogContext): Logger {
    const parentTransport = this.transport;
    const childTransport: LogTransport = {
      write(entry: LogEntry): void {
        parentTransport.write({
          ...entry,
          context: { ...baseContext, ...entry.context },
        });
      },
    };

    return new Logger(childTransport);
  }
}

// ── Singleton ──────────────────────────────────────────────────────────────

export const logger = new Logger();
