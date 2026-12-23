import fs from 'node:fs';
import path from 'node:path';
import { PautaItem } from '../../utils/pauta.js';
import { Afirmacao } from '../../stages/stage1b-afirmacoes.js';
import { FeedbackRedacao, redigirVerbete } from '../../stages/stage2-synthesis.js';
import { LlmFn } from '../../stages/llm.js';

/**
 * Serviço do lexicógrafo (redação com editor): escreve o rascunho
 * SOMENTE a partir das afirmações ancoradas (etapa 2). Casca fina
 * sobre src/stages/stage2-synthesis.ts para registro no Cordis;
 * fallback determinístico só em teste offline, montado das próprias
 * afirmações (nunca fato inventado).
 */

export interface SynthesizerInput {
  item: PautaItem;
  afirmacoes: Afirmacao[];
}

export type CorrectionFeedback = FeedbackRedacao;

export interface SynthesizerConfig {
  promptPath?: string;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  temperature?: number;
  allowTestFallback?: boolean;
  llmFn?: LlmFn;
}

export function sanitizeBaseUrl(raw: string): string {
  const match = raw.match(/https?:\/\/[^\s)\]]+/);
  return (match ? match[0] : raw).replace(/\/+$/, '');
}

/** Resolução resiliente do caminho do prompt. */
export function resolvePromptFile(candidatePath: string): string {
  if (fs.existsSync(candidatePath)) return candidatePath;
  const normalized = candidatePath.replace(/^\//, '');
  const fromCwd = path.resolve(process.cwd(), normalized);
  if (fs.existsSync(fromCwd)) return fromCwd;
  const fromBasename = path.resolve(process.cwd(), 'prompts', path.basename(candidatePath));
  if (fs.existsSync(fromBasename)) return fromBasename;
  throw new Error(`Arquivo de prompt não encontrado: ${candidatePath} (verificado em ${fromCwd})`);
}

export class SynthesizerService {
  private allowFallback: boolean;
  private llmFn?: LlmFn;

  constructor(config: SynthesizerConfig = {}) {
    // Garante que o prompt oficial existe (falha cedo, não na rodada).
    resolvePromptFile(config.promptPath || 'prompts/step2-lexicographer.md');
    this.llmFn = config.llmFn;
    const isTest = process.env.NODE_ENV === 'test';
    this.allowFallback = config.allowTestFallback ?? (isTest || process.env.ALLOW_TEST_FALLBACKS === 'true');
    if (config.apiKey) process.env.LEXICOGRAPHER_API_KEY = process.env.LEXICOGRAPHER_API_KEY || config.apiKey;
    if (config.baseUrl) process.env.LEXICOGRAPHER_BASE_URL = process.env.LEXICOGRAPHER_BASE_URL || config.baseUrl;
    if (config.model) process.env.LEXICOGRAPHER_MODEL = process.env.LEXICOGRAPHER_MODEL || config.model;
  }

  async synthesize(input: SynthesizerInput, feedback?: CorrectionFeedback): Promise<string> {
    try {
      return await redigirVerbete(input.item, input.afirmacoes, {
        llmFn: this.llmFn,
        feedback,
      });
    } catch (err: any) {
      if (!this.allowFallback) throw err;
      console.warn(`[Lexicógrafo]: sem LLM disponível (${err.message}). Fallback determinístico de teste a partir das afirmações.`);
      return this.fallbackDeterministico(input);
    }
  }

  /** Rascunho de teste montado só das afirmações (formato novo). */
  private fallbackDeterministico(input: SynthesizerInput): string {
    const { item, afirmacoes } = input;
    const lista = afirmacoes.map((a) => `- ${a.texto} [${a.id}]`).join('\n');
    const fontes = [...new Set(afirmacoes.map((a) => a.fonte))]
      .map((tipo) => `- Fonte ${tipo} — sustenta ${afirmacoes.filter((a) => a.fonte === tipo).map((a) => `[${a.id}]`).join(', ')}`)
      .join('\n');
    return `---
title: "${item.conceito}"
summary: "Rascunho de teste respondendo à pergunta da pauta a partir das afirmações ancoradas."
tags: ["design", "usabilidade"]
aliases: []
academic_anchors: ["Fonte da pauta"]
forca_evidencia: "heuristica"
forca_evidencia_nota: "Selo de teste: afirmações ancoradas nas fontes da pauta, sem experimento citado."
cross_references: []
---

## Em essência

${afirmacoes[0]?.texto ?? item.conceito} [${afirmacoes[0]?.id ?? 'A1'}]

## Quando usar, quando não usar

**Use quando**
${lista}

**Evite quando**
- A situação não corresponde ao que as afirmações sustentam [${afirmacoes[0]?.id ?? 'A1'}].

## Exemplo: certo × errado

Certo: aplicar o conceito conforme as afirmações acima. Errado: ignorá-las e decidir no achismo.

## Força da evidência

Heurística: o que sustenta são as afirmações ancoradas nas fontes da pauta; não sustenta número nem métrica não citados.

## Confusões comuns

- Confundir o conceito com vizinhos sem conferir a distinção nas fontes.

## Fontes

${fontes}

## Nota do curador

{{NOTA_CURADOR}}
`;
  }
}
