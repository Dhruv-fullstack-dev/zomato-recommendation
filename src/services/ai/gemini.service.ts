import { CIRCUIT_BREAKER_CONFIG } from '@/config/app.config';
import { CircuitBreaker, CircuitOpenError } from '@/lib/circuit-breaker';
import { ConfigurationError } from '@/lib/errors';
import { metrics } from '@/monitoring/metrics';

import { buildPrompt } from './prompt-builder';
import { parseAiResponse } from './response-parser';
import { GeminiError } from './types';

import type { AiRankingResponse, GeminiApiResponse, GeminiRankingInput, IGeminiService } from './types';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export class GeminiService implements IGeminiService {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly breaker: CircuitBreaker;

  constructor(config: { apiKey: string; model: string; timeoutMs?: number }) {
    if (!config.apiKey) {
      throw new ConfigurationError('GEMINI_API_KEY must be non-empty');
    }
    this.apiKey = config.apiKey;
    this.model = config.model;
    this.timeoutMs = config.timeoutMs ?? 10_000;
    this.breaker = new CircuitBreaker({
      name: 'gemini',
      failureThreshold: CIRCUIT_BREAKER_CONFIG.failureThreshold,
      openTimeoutMs: CIRCUIT_BREAKER_CONFIG.openTimeoutMs,
      halfOpenSuccessThreshold: CIRCUIT_BREAKER_CONFIG.halfOpenSuccessThreshold,
    });
  }

  async rankCandidates(input: GeminiRankingInput): Promise<AiRankingResponse> {
    const start = Date.now();

    try {
      const result = await this.breaker.call(async () => {
        const prompt = buildPrompt(input);
        const rawText = await this.callApi(prompt);
        return parseAiResponse(rawText, input.candidates);
      });

      metrics.recordGeminiCall(true, Date.now() - start);
      metrics.setCircuitBreakerState(false);
      return result;
    } catch (err) {
      const durationMs = Date.now() - start;

      if (err instanceof CircuitOpenError) {
        metrics.setCircuitBreakerState(true);
        metrics.recordGeminiCall(false, durationMs, 'API_ERROR');
        throw new GeminiError('Gemini circuit breaker is open — service unavailable', 'API_ERROR');
      }

      if (err instanceof GeminiError) {
        metrics.recordGeminiCall(
          false,
          durationMs,
          err.code as 'TIMEOUT' | 'RATE_LIMIT' | 'API_ERROR',
        );
        metrics.setCircuitBreakerState(this.breaker.getStats().state === 'OPEN');
        throw err;
      }

      metrics.recordGeminiCall(false, durationMs, 'API_ERROR');
      throw err;
    }
  }

  private async callApi(prompt: string): Promise<string> {
    const url = `${GEMINI_API_BASE}/models/${this.model}:generateContent?key=${this.apiKey}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        if (response.status === 429) {
          throw new GeminiError('Gemini rate limit exceeded', 'RATE_LIMIT');
        }
        throw new GeminiError(`Gemini API responded with HTTP ${response.status}`, 'API_ERROR');
      }

      const data = (await response.json()) as GeminiApiResponse;
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new GeminiError('Gemini API returned an empty response body', 'EMPTY_RESPONSE');
      }
      return text;
    } catch (err) {
      if (err instanceof GeminiError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new GeminiError(`Gemini request timed out after ${this.timeoutMs}ms`, 'TIMEOUT');
      }
      throw new GeminiError(
        `Unexpected Gemini error: ${err instanceof Error ? err.message : String(err)}`,
        'API_ERROR',
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
