import { z } from 'zod';
import { PautaItem } from '../utils/pauta.js';
import { FonteIngerida } from './stage1-ingestion.js';
import { LlmFn, lerPrompt, llmDoPapel, parseJsonDoLlm } from './llm.js';

/**
 * ETAPA 1b — Afirmações ancoradas (redação com editor).
 *
 * Antes de redigir, o LLM extrai das fontes ingeridas as afirmações
 * que elas sustentam, cada uma com o trecho LITERAL de apoio e a
 * fonte (primária/secundária). A redação (etapa 2) escreve só a
 * partir desta lista; a verificação (etapa 3) confere por código se
 * cada trecho existe mesmo na fonte guardada no staging.
 */

export const AfirmacaoSchema = z.object({
  id: z.string().regex(/^A\d+$/, 'id no formato A1, A2, ...'),
  texto: z.string().min(10, 'texto da afirmação curto demais'),
  trecho: z.string().min(30, 'trecho literal de apoio curto demais (mín. 30 caracteres)'),
  fonte: z.enum(['primaria', 'secundaria']),
});
export type Afirmacao = z.infer<typeof AfirmacaoSchema>;

export const AfirmacoesSchema = z.object({
  afirmacoes: z.array(AfirmacaoSchema).min(3, 'pelo menos 3 afirmações ancoradas'),
});

export async function extrairAfirmacoes(
  item: PautaItem,
  fontes: FonteIngerida[],
  options: { llmFn?: LlmFn; feedback?: string } = {}
): Promise<Afirmacao[]> {
  const llm = options.llmFn ?? llmDoPapel('LEXICOGRAPHER', { temperature: 0.1, json: true });
  const systemPrompt = lerPrompt('prompts/step1b-afirmacoes.md');
  const partes = [
    `[CONCEITO]: ${item.conceito}`,
    `[PERGUNTA]: ${item.pergunta ?? ''}`,
    ...fontes.map(
      (f) => `[FONTE_${f.tipo.toUpperCase()}] ${f.titulo} (${f.url}):\n${f.texto}`
    ),
  ];
  if (options.feedback) {
    partes.push(
      `[FEEDBACK_DE_CORRECAO]: a extração anterior foi reprovada na verificação. Corrija:\n${options.feedback}\nLembrete: trecho é cópia literal contínua da fonte, sem parafrasear.`
    );
  }
  const raw = await llm(systemPrompt, partes.join('\n\n'));
  return parseAfirmacoes(raw, fontes);
}

/** Valida o JSON do extrator: schema, ids únicos, fonte existente. */
export function parseAfirmacoes(raw: string, fontes: FonteIngerida[]): Afirmacao[] {
  const parsed = parseJsonDoLlm(raw, 'Afirmações');
  const result = AfirmacoesSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(
      `[Afirmações]: saída do extrator fora do schema: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`
    );
  }
  const afirmacoes = result.data.afirmacoes;
  const ids = new Set<string>();
  const tiposDisponiveis = new Set(fontes.map((f) => f.tipo));
  for (const a of afirmacoes) {
    if (ids.has(a.id)) throw new Error(`[Afirmações]: id duplicado ${a.id}.`);
    ids.add(a.id);
    if (!tiposDisponiveis.has(a.fonte)) {
      throw new Error(
        `[Afirmações]: ${a.id} cita fonte "${a.fonte}", mas a pauta só ingeriu ${[...tiposDisponiveis].join('/')}.`
      );
    }
  }
  return afirmacoes;
}

export function renderAfirmacoesJson(item: PautaItem, afirmacoes: Afirmacao[], now = new Date()): string {
  return (
    JSON.stringify(
      {
        conceito: item.conceito,
        slug: item.slug,
        pergunta: item.pergunta,
        extraido_em: now.toISOString(),
        afirmacoes,
      },
      null,
      2
    ) + '\n'
  );
}
