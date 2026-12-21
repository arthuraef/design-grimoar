import { sleep as defaultSleep } from './resiliencia.js';

export interface RetryOptions {
  maxRetries?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  factor?: number;
  /** Decide se vale retentar ESTE erro (ex.: 429 de cota não se retenta
   *  no mesmo provedor — troca-se de provedor). Padrão: transitórios. */
  shouldRetry?: (err: any) => boolean;
  /** Injetáveis para teste determinístico. */
  sleepFn?: (ms: number) => Promise<void>;
  randomFn?: () => number;
}

export function isRetryableTransient(err: any): boolean {
  const status = err?.status;
  if (typeof status === 'number') return [408, 425, 429, 500, 502, 503, 504].includes(status);
  const msg = String(err?.message || err);
  return /HTTP (408|425|429|500|502|503|504)\b|rate limit|UNAVAILABLE|high demand|ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|fetch failed|timeout/i.test(msg);
}

/**
 * Backoff exponencial com jitter cheio (full jitter) e respeito ao
 * Retry-After do provedor: se ele pediu uma espera, esperamos o que
 * ele pediu (com teto), nunca menos — insistir antes só queima cota.
 */
export async function withExponentialBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
  contextName: string = 'Operação'
): Promise<T> {
  const maxRetries = options.maxRetries ?? 3;
  const initialDelay = options.initialDelayMs ?? 2000;
  const maxDelay = options.maxDelayMs ?? 30000;
  const factor = options.factor ?? 2;
  const shouldRetry = options.shouldRetry ?? isRetryableTransient;
  const sleepFn = options.sleepFn ?? defaultSleep;
  const randomFn = options.randomFn ?? Math.random;

  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err: any) {
      attempt++;
      if (attempt > maxRetries || !shouldRetry(err)) {
        throw err;
      }
      const ceiling = Math.min(initialDelay * Math.pow(factor, attempt - 1), maxDelay);
      const jittered = Math.floor(randomFn() * ceiling);
      const retryAfter = typeof err?.retryAfterMs === 'number' ? err.retryAfterMs : 0;
      const delay = Math.min(Math.max(jittered, retryAfter), Math.max(maxDelay, retryAfter));
      console.warn(
        `⚠️ [Retry Backoff]: ${contextName} falhou (tentativa ${attempt}/${maxRetries}): ${String(err?.message || err).slice(0, 200)}. ` +
        `Aguardando ${(delay / 1000).toFixed(1)}s antes de retentar...`
      );
      await sleepFn(delay);
    }
  }
}
