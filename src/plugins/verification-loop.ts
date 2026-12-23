import { validateVerbete, VerbeteFrontmatter, extractFrontmatterAndBody } from '../schema.js';
import * as yaml from 'yaml';
import { PautaItem } from '../utils/pauta.js';
import { FonteIngerida } from '../stages/stage1-ingestion.js';
import { Afirmacao, extrairAfirmacoes } from '../stages/stage1b-afirmacoes.js';
import { redigirVerbete } from '../stages/stage2-synthesis.js';
import {
  RelatorioVerificacao,
  renderRelatorioVerificacao,
  verificarVerbete,
} from '../stages/stage3-auditor.js';
import { applyRedacaoMetadata, assertProntoParaPr } from '../utils/publicacao.js';
import { isDeferredError } from '../utils/resiliencia.js';
import { isTransientInfraError } from '../utils/dead-letter-queue.js';
import { LlmFn } from '../stages/llm.js';

/**
 * Loop da redação: afirmações ancoradas → redação só das afirmações →
 * verificação (código + 2º LLM) → hard gate Zod. Reprovação volta
 * para a etapa certa com o apontamento (trecho que não confere volta
 * para a extração; fato sem apoio volta para a redação), no máximo
 * maxAttempts vezes. Ninguém reescreve por cima de ninguém: o
 * verificador só aprova/reprova.
 *
 * Adiamento adaptativo (orçamento/cooldown/Crossref fora) propaga sem
 * contar como reprovação: a rodada adia, o item continua 'pronta'.
 */

export interface RedacaoLoopInput {
  item: PautaItem;
  fontes: FonteIngerida[];
}

export interface RedacaoLoopResult {
  success: true;
  attemptsUsed: number;
  afirmacoes: Afirmacao[];
  /** Markdown final com metadados do código e nota da pauta. */
  finalMarkdown: string;
  frontmatter: VerbeteFrontmatter;
  relatorio: RelatorioVerificacao;
  relatorioMarkdown: string;
  history: Array<{ attempt: number; passed: boolean; failureReason?: string }>;
}

export interface RedacaoLoopDeps {
  extrair?: typeof extrairAfirmacoes;
  redigir?: typeof redigirVerbete;
  verificar?: typeof verificarVerbete;
  llmAfirmacoes?: LlmFn;
  llmRedacao?: LlmFn;
  llmVerificador?: LlmFn;
  fetchFn?: typeof fetch;
  now?: () => Date;
}

export class VerificationLoopController {
  private maxAttempts: number;
  private deps: RedacaoLoopDeps;

  constructor(options: { maxAttempts?: number; deps?: RedacaoLoopDeps } = {}) {
    this.maxAttempts = options.maxAttempts ?? 3;
    this.deps = options.deps ?? {};
  }

  /** Adaptação de ritmo: perto do orçamento de LLM, menos tentativas. */
  setMaxAttempts(n: number): void {
    this.maxAttempts = Math.max(1, n);
  }

  async runLoop(input: RedacaoLoopInput): Promise<RedacaoLoopResult> {
    const extrair = this.deps.extrair ?? extrairAfirmacoes;
    const redigir = this.deps.redigir ?? redigirVerbete;
    const verificar = this.deps.verificar ?? verificarVerbete;
    const now = this.deps.now ?? (() => new Date());
    const history: RedacaoLoopResult['history'] = [];

    let afirmacoes: Afirmacao[] | null = null;
    let feedbackExtracao: string | undefined;
    let feedbackRedacao: { tentativa: number; problemas: string[]; rascunhoAnterior?: string } | undefined;
    let ultimoErro = '';

    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      console.log(`\n--- 🔁 Redação, tentativa ${attempt} de ${this.maxAttempts} ---`);
      try {
        if (!afirmacoes) {
          afirmacoes = await extrair(input.item, input.fontes, {
            llmFn: this.deps.llmAfirmacoes,
            feedback: feedbackExtracao,
          });
          console.log(`📌 [Afirmações]: ${afirmacoes.length} afirmações ancoradas extraídas.`);
        }

        const rascunho = await redigir(input.item, afirmacoes, {
          llmFn: this.deps.llmRedacao,
          feedback: feedbackRedacao,
        });

        const relatorio = await verificar(
          { item: input.item, fontes: input.fontes, afirmacoes, rascunhoMarkdown: rascunho },
          { llmFn: this.deps.llmVerificador, fetchFn: this.deps.fetchFn, now: now() }
        );

        if (!relatorio.aprovado) {
          ultimoErro = relatorio.problemas.join('; ');
          history.push({ attempt, passed: false, failureReason: ultimoErro });
          console.warn(`❌ [Tentativa ${attempt}]: verificação reprovou: ${ultimoErro}`);
          // Trecho que não confere é defeito da extração; o resto é
          // da redação. Cada um volta para a sua etapa.
          const problemaDeTrecho = relatorio.problemas.some((p) => p.includes('trecho de apoio não encontrado'));
          if (problemaDeTrecho) {
            feedbackExtracao = relatorio.problemas.join('\n');
            afirmacoes = null;
            feedbackRedacao = undefined;
          } else {
            feedbackRedacao = { tentativa: attempt + 1, problemas: relatorio.problemas, rascunhoAnterior: rascunho };
          }
          continue;
        }

        // Metadados pelo código + nota da pauta, depois hard gate.
        // Do rascunho só sobrevivem os campos editoriais; o resto é
        // pauta/código (applyRedacaoMetadata sobrescreve).
        const { rawFrontmatter } = extractFrontmatterAndBody(rascunho);
        let editorial: any = {};
        try {
          editorial = rawFrontmatter ? yaml.parse(rawFrontmatter) ?? {} : {};
        } catch {
          editorial = {};
        }
        const frontmatterBase = {
          title: input.item.conceito,
          slug: input.item.slug,
          id: `${input.item.slug}-${input.item.dominio.slice(0, 2)}`,
          domain: input.item.dominio,
          subdomain: input.item.subdominio,
          status: 'rascunho',
          version: '1.0.0',
          created_at: now().toISOString(),
          updated_at: now().toISOString(),
          summary: editorial.summary || input.item.pergunta || input.item.conceito,
          tags: Array.isArray(editorial.tags) && editorial.tags.length ? editorial.tags : ['design'],
          aliases: Array.isArray(editorial.aliases) ? editorial.aliases : [],
          academic_anchors:
            Array.isArray(editorial.academic_anchors) && editorial.academic_anchors.length
              ? editorial.academic_anchors
              : ['Fonte da pauta'],
          sources: [],
          cross_references: Array.isArray(editorial.cross_references) ? editorial.cross_references : [],
          distinction_criteria: [],
          typed_relations: [],
          forca_evidencia: editorial.forca_evidencia,
          forca_evidencia_nota: editorial.forca_evidencia_nota,
        } as VerbeteFrontmatter;

        const acessadoEmPorUrl: Record<string, string> = {};
        for (const f of input.fontes) acessadoEmPorUrl[f.url] = f.acessadoEm;
        const stamped = applyRedacaoMetadata(rascunho, frontmatterBase, {
          item: input.item,
          acessadoEmPorUrl,
          afirmacoesConferidas: relatorio.afirmacoesConferidas,
          now: now(),
        });

        const zod = validateVerbete(stamped.markdown);
        if (!zod.isValid || !zod.frontmatter) {
          ultimoErro = `Hard gate Zod: ${zod.errors.join('; ')}`;
          history.push({ attempt, passed: false, failureReason: ultimoErro });
          console.warn(`❌ [Tentativa ${attempt}]: ${ultimoErro}`);
          feedbackRedacao = { tentativa: attempt + 1, problemas: zod.errors, rascunhoAnterior: rascunho };
          continue;
        }

        assertProntoParaPr(zod.frontmatter, input.item);
        history.push({ attempt, passed: true });
        console.log(
          `✅ [Tentativa ${attempt}]: aprovado — ${relatorio.afirmacoesConferidas} afirmações conferidas, pronto para PR (rascunho).`
        );
        return {
          success: true,
          attemptsUsed: attempt,
          afirmacoes,
          finalMarkdown: stamped.markdown,
          frontmatter: zod.frontmatter,
          relatorio,
          relatorioMarkdown: renderRelatorioVerificacao(input.item, relatorio),
          history,
        };
      } catch (err: any) {
        // Infra/orçamento: adia sem reprovar nem queimar tentativa.
        if (isDeferredError(err) || isTransientInfraError(String(err.message || err))) {
          throw err;
        }
        ultimoErro = err.message;
        history.push({ attempt, passed: false, failureReason: ultimoErro });
        console.warn(`❌ [Tentativa ${attempt}]: ${ultimoErro}`);
        if (attempt >= this.maxAttempts) break;
        // Erro de parse/schema da extração: re-extrai com feedback.
        if (!afirmacoes) feedbackExtracao = ultimoErro;
        else feedbackRedacao = { tentativa: attempt + 1, problemas: [ultimoErro] };
      }
    }

    throw new Error(
      `[Loop de Redação Esgotado]: "${input.item.conceito}" reprovado após ${this.maxAttempts} tentativas. Último problema: ${ultimoErro}`
    );
  }
}
