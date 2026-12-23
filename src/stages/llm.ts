import fs from 'node:fs';
import { buildProviderChain, callLlmChain } from '../utils/llm-chain.js';
import { resolvePromptFile, sanitizeBaseUrl } from '../plugins/plugin-synthesizer/synthesizer.js';

/**
 * Chamada LLM por papel da redação, reaproveitando a cadeia de
 * provedores resiliente (orçamento interno, breaker, reserva
 * flash→flash-lite/OpenRouter — RESILIENCIA.md).
 *
 * Papéis e envs (nomes legados mantidos para os secrets do workflow
 * continuarem valendo): LEXICOGRAPHER_* para afirmações+redação,
 * ACADEMIC_AUDITOR_* para o verificador (2º LLM, cadeia separada —
 * isolamento generator-verifier).
 */

export type PapelLlm = 'LEXICOGRAPHER' | 'ACADEMIC_AUDITOR';

export type LlmFn = (systemPrompt: string, userMessage: string) => Promise<string>;

export function llmDoPapel(
  papel: PapelLlm,
  options: { temperature?: number; json?: boolean } = {}
): LlmFn {
  return async (systemPrompt: string, userMessage: string) => {
    const apiKey =
      process.env[`${papel}_API_KEY`] ||
      (papel === 'LEXICOGRAPHER' ? process.env.DEEPSEEK_API_KEY || process.env.OPENAI_API_KEY : process.env.OPENAI_API_KEY || process.env.DEEPSEEK_API_KEY);
    const baseUrl = sanitizeBaseUrl(
      process.env[`${papel}_BASE_URL`] ||
        (papel === 'LEXICOGRAPHER'
          ? process.env.DEEPSEEK_BASE_URL || (process.env.DEEPSEEK_API_KEY ? 'https://api.deepseek.com' : 'https://api.openai.com/v1')
          : process.env.OPENAI_BASE_URL || (process.env.OPENAI_API_KEY ? 'https://api.openai.com/v1' : 'https://api.deepseek.com'))
    );
    const model =
      process.env[`${papel}_MODEL`] ||
      (papel === 'LEXICOGRAPHER'
        ? process.env.DEEPSEEK_MODEL || (process.env.DEEPSEEK_API_KEY ? 'deepseek-chat' : 'gpt-4o')
        : process.env.OPENAI_MODEL || (process.env.OPENAI_API_KEY ? 'gpt-4o' : 'deepseek-reasoner'));
    const chain = buildProviderChain(papel, { apiKey, baseUrl, model });
    if (chain.length === 0) {
      throw new Error(
        `[${papel}]: nenhuma chave de LLM configurada (${papel}_API_KEY). Rodada encerrada sem publicar.`
      );
    }
    console.log(`[${papel}]: cadeia ${chain.map((p) => `${p.name}/${p.model}`).join(' -> ')}`);
    return callLlmChain(
      papel === 'LEXICOGRAPHER' ? 'Lexicógrafo' : 'Verificador',
      chain,
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      options.temperature ?? (papel === 'LEXICOGRAPHER' ? 0.2 : 0.1),
      fetch,
      options.json ? { response_format: { type: 'json_object' } } : {}
    );
  };
}

export function lerPrompt(caminho: string): string {
  return fs.readFileSync(resolvePromptFile(caminho), 'utf-8');
}

/** Parse tolerante de JSON de LLM (cerca markdown, escapes inválidos). */
export function parseJsonDoLlm(raw: string, contexto: string): any {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  try {
    return JSON.parse(cleaned);
  } catch (firstErr) {
    try {
      const fixed = cleaned.replace(/\\([^"\\\/bfnrtu]|u(?!([0-9a-fA-F]{4})))/g, '\\\\$1');
      return JSON.parse(fixed);
    } catch {
      throw new Error(`[${contexto}]: retorno do LLM não é JSON válido: ${(firstErr as Error).message}. Retorno bruto: ${raw.slice(0, 500)}`);
    }
  }
}
