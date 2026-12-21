import { withExponentialBackoff } from './retry.js';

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
 *   GROQ_API_KEY (+ GROQ_MODEL), OPENROUTER_API_KEY (+ OPENROUTER_MODEL)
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
  if (env.GROQ_API_KEY) {
    chain.push({
      name: 'groq',
      apiKey: env.GROQ_API_KEY,
      baseUrl: sanitizeBaseUrl(env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1'),
      model: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    });
  }
  if (env.OPENROUTER_API_KEY) {
    chain.push({
      name: 'openrouter',
      apiKey: env.OPENROUTER_API_KEY,
      baseUrl: sanitizeBaseUrl(env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'),
      model: env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free',
    });
  }
  return chain;
}

function isProviderFailure(message: string): boolean {
  return /HTTP (400|401|403|404|408|409|422|429|500|502|503|504)|model|quota|rate|auth|not found|unavailable|timeout/i.test(message);
}

/** Chama chat/completions percorrendo a cadeia até um provedor responder. */
export async function callLlmChain(
  role: string,
  chain: LlmProvider[],
  messages: Array<{ role: string; content: string }>,
  temperature: number,
  fetchFn: typeof fetch = fetch,
  extraBody: Record<string, any> = {}
): Promise<string> {
  let lastError: Error | null = null;
  for (let i = 0; i < chain.length; i++) {
    const provider = chain[i];
    const endpoint = `${provider.baseUrl}/chat/completions`;
    try {
      return await withExponentialBackoff(
        async () => {
          const response = await fetchFn(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${provider.apiKey}` },
            body: JSON.stringify({ model: provider.model, messages, temperature, ...extraBody }),
          });
          if (!response.ok) {
            throw new Error(`[${role} API Error HTTP ${response.status} via ${provider.name}/${provider.model}]: ${await response.text()}`);
          }
          const data: any = await response.json();
          const text = data.choices?.[0]?.message?.content;
          if (!text) throw new Error(`[${role}]: API retornou resposta vazia (${provider.name}).`);
          return String(text).trim();
        },
        { maxRetries: 2, initialDelayMs: 2000 },
        `${role} (${provider.name}/${provider.model})`
      );
    } catch (err: any) {
      lastError = err;
      const next = chain[i + 1];
      if (next && isProviderFailure(err.message)) {
        switchLog.push({ role, from: `${provider.name}/${provider.model}`, to: `${next.name}/${next.model}`, reason: err.message.slice(0, 300), at: new Date().toISOString() });
        console.warn(`⚠️ [${role}]: Provedor ${provider.name} (${provider.model}) falhou (${err.message.slice(0, 160)}). Trocando para ${next.name} (${next.model})...`);
        continue;
      }
      throw err;
    }
  }
  throw lastError || new Error(`[${role}]: Nenhum provedor LLM configurado.`);
}
