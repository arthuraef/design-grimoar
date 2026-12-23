import { PautaItem } from '../utils/pauta.js';
import { Afirmacao } from './stage1b-afirmacoes.js';
import { LlmFn, lerPrompt, llmDoPapel } from './llm.js';

/**
 * ETAPA 2 — Redação (lexicógrafo).
 *
 * Escreve o rascunho SOMENTE a partir das afirmações ancoradas da
 * etapa 1b, no formato de decisão de 7 seções (prompts/
 * step2-lexicographer.md). Fato fora da lista é proibido; a Nota do
 * curador é placeholder — o código insere o texto de Arthur da pauta
 * (src/utils/publicacao.ts). Metadados, fontes e datas são do código.
 */

export interface FeedbackRedacao {
  tentativa: number;
  /** Apontamentos do verificador (código + 2º LLM) ou erros de schema. */
  problemas: string[];
  rascunhoAnterior?: string;
}

export async function redigirVerbete(
  item: PautaItem,
  afirmacoes: Afirmacao[],
  options: { llmFn?: LlmFn; feedback?: FeedbackRedacao } = {}
): Promise<string> {
  const llm = options.llmFn ?? llmDoPapel('LEXICOGRAPHER', { temperature: 0.2 });
  const systemPrompt = lerPrompt('prompts/step2-lexicographer.md');
  const partes = [
    `[CONCEITO]: ${item.conceito} — o title do verbete deve ser exatamente este conceito.`,
    `[PERGUNTA]: ${item.pergunta ?? ''}`,
    `[AFIRMACOES]:\n${afirmacoes
      .map((a) => `- [${a.id}] (fonte ${a.fonte}) ${a.texto}\n  Trecho de apoio: "${a.trecho}"`)
      .join('\n')}`,
  ];
  if (options.feedback) {
    partes.push(
      [
        `[FEEDBACK_DE_CORRECAO]: tentativa ${options.feedback.tentativa}. O rascunho anterior foi REPROVADO na verificação:`,
        ...options.feedback.problemas.map((p) => `- ${p}`),
        'Corrija sem introduzir fato fora das afirmações. Retorne o documento completo de novo.',
        ...(options.feedback.rascunhoAnterior
          ? [`[RASCUNHO_ANTERIOR]:\n${options.feedback.rascunhoAnterior}`]
          : []),
      ].join('\n')
    );
  }
  const markdown = await llm(systemPrompt, partes.join('\n\n'));
  return markdown.trim().replace(/^```(?:markdown|md)?\s*/i, '').replace(/\s*```$/i, '').trim();
}
