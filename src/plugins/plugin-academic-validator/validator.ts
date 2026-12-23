import { PautaItem } from '../../utils/pauta.js';
import { Afirmacao } from '../../stages/stage1b-afirmacoes.js';
import { resolvePromptFile } from '../plugin-synthesizer/synthesizer.js';
import { LlmFn, lerPrompt, llmDoPapel, parseJsonDoLlm } from '../../stages/llm.js';
import { PLACEHOLDER_NOTA_CURADOR } from '../../utils/publicacao.js';

/**
 * Verificador (2º LLM) da redação: só aponta fato sem apoio na lista
 * de afirmações ancoradas e aprova/reprova — nunca reescreve. A
 * conferência de trecho/DOI/título é do código (etapa 3). Nome de
 * classe legado mantido para o registro no Cordis; o papel não é
 * mais "auditoria acadêmica".
 */

export interface VerificacaoLlmResult {
  status: 'APPROVED' | 'REJECTED';
  sem_apoio: string[];
  critique?: string;
}

/** Compat com o tipo antigo. */
export type AcademicAuditResult = VerificacaoLlmResult & {
  academic_anchor_added: string[];
  audited_markdown: string;
  claims_audited?: Array<{ claim: string; anchor: string; verified: boolean; justification: string }>;
};

export interface AcademicValidatorConfig {
  promptPath?: string;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  temperature?: number;
  allowTestFallback?: boolean;
  llmFn?: LlmFn;
}

export class AcademicValidatorService {
  private allowFallback: boolean;
  private llmFn?: LlmFn;

  constructor(config: AcademicValidatorConfig = {}) {
    resolvePromptFile(config.promptPath || 'prompts/step3-verificador.md');
    this.llmFn = config.llmFn;
    const isTest = process.env.NODE_ENV === 'test';
    this.allowFallback = config.allowTestFallback ?? (isTest || process.env.ALLOW_TEST_FALLBACKS === 'true');
    if (config.apiKey) process.env.ACADEMIC_AUDITOR_API_KEY = process.env.ACADEMIC_AUDITOR_API_KEY || config.apiKey;
    if (config.baseUrl) process.env.ACADEMIC_AUDITOR_BASE_URL = process.env.ACADEMIC_AUDITOR_BASE_URL || config.baseUrl;
    if (config.model) process.env.ACADEMIC_AUDITOR_MODEL = process.env.ACADEMIC_AUDITOR_MODEL || config.model;
  }

  async validate(input: {
    item: PautaItem;
    afirmacoes: Afirmacao[];
    rascunhoMarkdown: string;
  }): Promise<VerificacaoLlmResult> {
    const llm = this.llmFn ?? llmDoPapel('ACADEMIC_AUDITOR', { temperature: 0.1, json: true });
    try {
      const raw = await llm(
        lerPrompt('prompts/step3-verificador.md'),
        [
          `[CONCEITO]: ${input.item.conceito}`,
          `[PERGUNTA]: ${input.item.pergunta ?? ''}`,
          `[AFIRMACOES]:\n${input.afirmacoes.map((a) => `- [${a.id}] (fonte ${a.fonte}) ${a.texto}`).join('\n')}`,
          `[RASCUNHO]:\n${input.rascunhoMarkdown}`,
        ].join('\n\n')
      );
      const parsed = parseJsonDoLlm(raw, 'Verificador');
      const semApoio = Array.isArray(parsed.sem_apoio) ? parsed.sem_apoio.map(String) : [];
      return {
        status: parsed.status === 'APPROVED' && semApoio.length === 0 ? 'APPROVED' : 'REJECTED',
        sem_apoio: semApoio,
        critique: parsed.critique,
      };
    } catch (err: any) {
      if (!this.allowFallback) throw err;
      console.warn(`[Verificador]: sem LLM disponível (${err.message}). Verificação determinística de teste.`);
      return this.deterministicAudit(input);
    }
  }

  /**
   * Fallback offline: confere o que dá sem LLM — placeholder da nota,
   * título e citações [A#] existentes na lista.
   */
  public deterministicAudit(input: {
    item: PautaItem;
    afirmacoes: Afirmacao[];
    rascunhoMarkdown: string;
  }): VerificacaoLlmResult {
    const semApoio: string[] = [];
    const ids = new Set(input.afirmacoes.map((a) => a.id));
    for (const m of input.rascunhoMarkdown.matchAll(/\[(A\d+)\]/g)) {
      if (!ids.has(m[1])) semApoio.push(`Citação [${m[1]}] não existe na lista de afirmações.`);
    }
    if (!input.rascunhoMarkdown.includes(PLACEHOLDER_NOTA_CURADOR)) {
      semApoio.push('Nota do curador sem placeholder: nota é texto de Arthur, nunca do LLM.');
    }
    return {
      status: semApoio.length === 0 ? 'APPROVED' : 'REJECTED',
      sem_apoio: semApoio,
      critique: semApoio.length ? 'Reprovado na verificação determinística de teste.' : 'Aprovado na verificação determinística de teste.',
    };
  }
}

export { AcademicValidatorService as VerificadorService };
