import { withExponentialBackoff } from './retry.js';
import {
  DeferredError,
  HttpStatusError,
  UsageLedger,
  fetchWithTimeout,
  getUsageLedger,
  parseRetryAfterMs,
  sleep as defaultSleep,
} from './resiliencia.js';

/**
 * Cadeia de provedores LLM (Fase 5): principal atual primeiro; reservas só
 * ativam se a chave já existir no ambiente (nenhuma conta/chave nova é
 * criada). Troca automática em erro de modelo/cota/auth, com registro
 * para o resumo da rodada. Lexicógrafo e auditor usam cadeias separadas
 * (isolamento Generator-Verifier preservado).
 *
 * Configuração por variáveis de ambiente, por papel (LEXICOGRAPHER/ACADEMIC_AUDITOR):
 *   <PAPEL>_API_KEY / <PAPEL>_BASE_URL / <PAPEL>_MODEL          (principal)
 *   <PAPEL>_FALLBACK_API_KEY / _FALLBACK_BASE_URL / _FALLBACK_MODEL
 *   OPENROUTER_API_KEY (+ OPENROUTER_MODEL) — reserva externa recomendada
 *   GROQ_API_KEY (+ GROQ_MODEL) — reserva externa alternativa
 *
 * Reserva externa (21/12/2026, ordem de Arthur após 503 duplo do Gemini):
 * OpenRouter free = 20 req/min e 50 req/dia sem compra (1.000/dia após
 * US$ 10 em créditos), sem teto de tokens — cabe verbete longo em PT-BR.
 * Groq free = 30 req/min, 1.000 req/dia, mas só 8.000 tokens/min e
 * 200.000 tokens/dia nos modelos de chat atuais (gpt-oss-120b/20b,
 * qwen3.8-27b; llama-3.3-70b saiu do free em ago/2026): o teto de
 * tokens/min inviabiliza fonte longa + verbete numa chamada só.
 * Por isso OpenRouter entra antes do Groq na cadeia.
 */

export interface LlmProvider {
  name: string;
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface LlmSwitchRecord {
  role: string;
  from: string;
  to: string;
  reason: string;
  at: string;
}

const switchLog: LlmSwitchRecord[] = [];
export function getLlmSwitchLog(): LlmSwitchRecord[] {
  return [...switchLog];
}

function sanitizeBaseUrl(raw: string): string {
  const match = raw.match(/https?:\/\/[^\s)\]]+/);
  return (match ? match[0] : raw).replace(/\/+$/, '');
}

export function buildProviderChain(
  role: 'LEXICOGRAPHER' | 'ACADEMIC_AUDITOR',
  primary: { apiKey?: string; baseUrl: string; model: string },
  env: NodeJS.ProcessEnv = process.env
): LlmProvider[] {
  const chain: LlmProvider[] = [];
  if (primary.apiKey) {
    chain.push({ name: `${role.toLowerCase()}-principal`, apiKey: primary.apiKey, baseUrl: sanitizeBaseUrl(primary.baseUrl), model: primary.model });
  }
  const fbKey = env[`${role}_FALLBACK_API_KEY`];
  if (fbKey) {
    chain.push({
      name: `${role.toLowerCase()}-fallback`,
      apiKey: fbKey,
      baseUrl: sanitizeBaseUrl(env[`${role}_FALLBACK_BASE_URL`] || primary.baseUrl),
      model: env[`${role}_FALLBACK_MODEL`] || primary.model,
    });
  }
  // Modelo reserva no mesmo provedor principal (ex.: variante estável).
  // Sem configuração explícita, a família Gemini flash alterna entre
  // flash e flash-lite: um 503 de alta demanda num modelo não derruba
  // a rodada inteira (incidente 20-21/12/2026).
  const fbModel = env[`${role}_FALLBACK_MODEL_SAME_PROVIDER`] ||
    (primary.model === 'gemini-3.5-flash' ? 'gemini-3.5-flash-lite'
      : primary.model === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash'
      : undefined);
  if (primary.apiKey && fbModel && fbModel !== primary.model) {
    chain.push({ name: `${role.toLowerCase()}-modelo-reserva`, apiKey: primary.apiKey, baseUrl: sanitizeBaseUrl(primary.baseUrl), model: fbModel });
  }
  if (env.OPENROUTER_API_KEY) {
    chain.push({
      name: 'openrouter',
      apiKey: env.OPENROUTER_API_KEY,
      baseUrl: sanitizeBaseUrl(env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'),
      // Roteador free: escolhe um modelo :free disponível por chamada;
      // modelo free específico some da lista sem aviso e quebraria a reserva.
      model: env.OPENROUTER_MODEL || 'openrouter/free',
    });
  }
  if (env.GROQ_API_KEY) {
    chain.push({
      name: 'groq',
      apiKey: env.GROQ_API_KEY,
      baseUrl: sanitizeBaseUrl(env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1'),
      model: env.GROQ_MODEL || 'openai/gpt-oss-120b',
    });
  }
  return chain;
}

function isProviderFailure(message: string): boolean {
  return /HTTP (400|401|402|403|404|408|409|422|429|500|502|503|504)|model|quota|rate|auth|not found|unavailable|timeout/i.test(message);
}

export interface CallLlmChainOptions {
  ledger?: UsageLedger;
  sleepFn?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  now?: () => Date;
}

/**
 * Chama chat/completions percorrendo a cadeia até um provedor responder.
 * Adaptação antes do limite, nunca depois:
 * - provedor com orçamento interno do dia esgotado ou circuit breaker
 *   aberto é PULADO sem gastar chamada (vai direto para a reserva);
 * - ritmo mínimo entre chamadas ao mesmo modelo (sem rajada);
 * - timeout duro por chamada;
 * - 429/402 (cota) NÃO se retenta no mesmo provedor: abre cooldown
 *   pelo Retry-After pedido e troca de modelo/provedor;
 * - 503/502/504: uma retentativa com backoff+jitter, depois troca;
 * - se TODOS os provedores estão em orçamento/cooldown, lança
 *   DeferredError: a rodada adia sem falhar, sem quarentena e sem alerta.
 */
export async function callLlmChain(
  role: string,
  chain: LlmProvider[],
  messages: Array<{ role: string; content: string }>,
  temperature: number,
  fetchFn: typeof fetch = fetch,
  extraBody: Record<string, any> = {},
  options: CallLlmChainOptions = {}
): Promise<string> {
  const ledger = options.ledger ?? getUsageLedger();
  const sleepFn = options.sleepFn ?? defaultSleep;
  const timeoutMs = options.timeoutMs ?? parseInt(process.env.GRIMOAR_LLM_TIMEOUT_MS || '90000', 10);
  const now = options.now ?? (() => new Date());
  let lastError: Error | null = null;
  const skipped: string[] = [];

  for (let i = 0; i < chain.length; i++) {
    const provider = chain[i];
    const breakerKey = `llm:${ledger.llmKey(provider.baseUrl, provider.model)}`;

    const openUntil = ledger.breakerOpenUntil(breakerKey, now());
    if (openUntil) {
      skipped.push(`${provider.name}/${provider.model} em cooldown até ${openUntil.toISOString()}`);
      console.warn(`🔌 [${role}]: ${provider.name} (${provider.model}) em cooldown até ${openUntil.toISOString()}; pulando sem gastar chamada.`);
      continue;
    }
    const budget = ledger.checkLlmBudget(provider.baseUrl, provider.model, now());
    if (!budget.allowed) {
      skipped.push(`${provider.name}/${provider.model}: ${budget.reason}`);
      console.warn(`🛡️ [${role}]: ${budget.reason}; pulando para a reserva sem bater no limite do provedor.`);
      continue;
    }

    const endpoint = `${provider.baseUrl}/chat/completions`;
    try {
      const text = await withExponentialBackoff(
        async () => {
          const wait = ledger.llmPacingWaitMs(provider.baseUrl, provider.model, now());
          if (wait > 0) {
            console.log(`⏳ [${role}]: Ritmo adaptativo: aguardando ${(wait / 1000).toFixed(1)}s antes de chamar ${provider.model} de novo.`);
            await sleepFn(wait);
          }
          ledger.recordLlmCall(provider.baseUrl, provider.model, now());
          const response = await fetchWithTimeout(fetchFn, endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${provider.apiKey}` },
            body: JSON.stringify({
              model: provider.model, messages, temperature,
              // O roteador free do OpenRouter pode cair num modelo sem
              // structured output; response_format viraria HTTP 400 e
              // mataria a reserva. O prompt já exige JSON e o parser do
              // auditor é tolerante, então o campo é omitido só aqui.
              ...(provider.name === 'openrouter'
                ? Object.fromEntries(Object.entries(extraBody).filter(([k]) => k !== 'response_format'))
                : extraBody),
            }),
          }, timeoutMs);
          if (!response.ok) {
            const body = await response.text();
            const retryAfterMs = parseRetryAfterMs(
              typeof (response as any).headers?.get === 'function' ? (response as any).headers.get('retry-after') : null,
              body,
              now().getTime()
            );
            throw new HttpStatusError(
              `[${role} API Error HTTP ${response.status} via ${provider.name}/${provider.model}]: ${body}`,
              response.status,
              retryAfterMs
            );
          }
          const data: any = await response.json();
          const content = data.choices?.[0]?.message?.content;
          if (!content) throw new Error(`[${role}]: API retornou resposta vazia (${provider.name}).`);
          return String(content).trim();
        },
        {
          maxRetries: 1,
          initialDelayMs: 3000,
          maxDelayMs: 30000,
          sleepFn,
          // Cota/auth/modelo: retentar no mesmo provedor só queima cota.
          shouldRetry: (err: any) => [408, 500, 502, 503, 504].includes(err?.status) || /timeout|fetch failed|ECONNRESET|ETIMEDOUT/i.test(String(err?.message || err)),
        },
        `${role} (${provider.name}/${provider.model})`
      );
      ledger.recordBreakerSuccess(breakerKey, now());
      return text;
    } catch (err: any) {
      lastError = err;
      const status = err?.status;
      if (status === 429 || status === 402) {
        // Cota: cooldown pelo tempo pedido (ou 1h) e troca de provedor.
        ledger.recordBreakerFailure(breakerKey, err.message, {
          retryAfterMs: err.retryAfterMs,
          forceOpenMs: err.retryAfterMs ?? 3600_000,
          now: now(),
        });
      } else if ([408, 500, 502, 503, 504].includes(status) || /timeout|fetch failed|ECONNRESET|ETIMEDOUT|UNAVAILABLE|high demand/i.test(String(err?.message || err))) {
        ledger.recordBreakerFailure(breakerKey, err.message, { retryAfterMs: err?.retryAfterMs, now: now() });
      }
      const next = chain[i + 1];
      if (next && isProviderFailure(err.message)) {
        switchLog.push({ role, from: `${provider.name}/${provider.model}`, to: `${next.name}/${next.model}`, reason: err.message.slice(0, 300), at: now().toISOString() });
        console.warn(`⚠️ [${role}]: Provedor ${provider.name} (${provider.model}) falhou (${err.message.slice(0, 160)}). Trocando para ${next.name} (${next.model})...`);
        continue;
      }
      if (!next && isProviderFailure(err.message) && [402, 408, 429, 500, 502, 503, 504].includes(status)) {
        throw new DeferredError(
          `[${role}]: todos os provedores LLM indisponíveis agora (${err.message.slice(0, 200)}). Rodada adiada para a próxima janela; candidato volta à fila sem quarentena.`,
          'global',
          err?.retryAfterMs
        );
      }
      throw err;
    }
  }
  if (skipped.length && chain.length) {
    throw new DeferredError(
      `[${role}]: nenhum provedor LLM disponível sem bater em limite (${skipped.join('; ')}). Rodada adiada; candidato volta à fila sem quarentena.`,
      'global'
    );
  }
  throw lastError || new Error(`[${role}]: Nenhum provedor LLM configurado.`);
}
