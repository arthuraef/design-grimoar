import fs from 'node:fs';
import path from 'node:path';
import { Context } from '@deepseek-ai/cordis';
import dotenv from 'dotenv';
import ingestorPlugin, { IngestorPlugin } from './plugins/plugin-ingestor/index.js';
import synthesizerPlugin from './plugins/plugin-synthesizer/index.js';
import academicValidatorPlugin from './plugins/plugin-academic-validator/index.js';
import publisherPlugin, { PublisherPlugin } from './plugins/plugin-publisher/index.js';
import hermesNotifierPlugin, { HermesNotifierPlugin } from './plugins/plugin-hermes-notifier/index.js';
import { VerificationLoopController } from './plugins/verification-loop.js';
import { ExecutionLock } from './utils/lock.js';
import {
  BatchCandidateOutcome,
  BatchStatePersistence,
  formatBatchSummary,
  writeGithubStepSummary,
} from './utils/batch-report.js';
import { writeHealthReport, raiseFailureAlert } from './utils/observability.js';
import { adaptBatchPlan, getUsageLedger, isDeferredError } from './utils/resiliencia.js';
import { loadPauta, selectNextPautaItem, PautaItem } from './utils/pauta.js';
import { podeAbrirPrDeVerbete } from './utils/github-pr.js';
import { DeadLetterQueue } from './utils/dead-letter-queue.js';
import {
  ingerirFontesDaPauta,
  lerFontesDoStaging,
  isFonteInvalida,
  FonteIngerida,
} from './stages/stage1-ingestion.js';
import { renderAfirmacoesJson } from './stages/stage1b-afirmacoes.js';
import { abrirPrDoVerbete } from './stages/stage5-git.js';

dotenv.config();

/**
 * Orquestrador da redação com editor (23/12/2026).
 *
 * Rodada diária, lote de 1: pauta de Arthur (pergunta + fontes + nota
 * do curador) → ingestão guardada no staging → afirmações ancoradas →
 * redação só das afirmações → verificação (trecho/DOI/título + 2º
 * LLM) → PR verbete/<slug> para Arthur revisar e mergear. Nada
 * publica direto no main; teto de 3 PRs abertos; rodízio de
 * domínios (Arthur, 27/12/2026). Sem pauta pronta, a rodada
 * registra e encerra verde.
 *
 * Modos (workflow com menor privilégio):
 * - --ingestao: job somente-leitura, sem GITHUB_TOKEN de escrita.
 *   Seleciona a pauta e guarda as fontes em taxonomia/_staging/.
 * - --redacao: job com escrita; consome o staging, confere o teto de
 *   PRs e abre o PR. Não lê a web.
 * - --batch: os dois em sequência (uso local/manual).
 */

const SELECIONADO_PATH = path.resolve('taxonomia/_staging/selecionado.json');

export class GrimoarOrchestrator {
  private ingestor: IngestorPlugin;
  private publisher: PublisherPlugin;
  private notifier: HermesNotifierPlugin;
  private loopController: VerificationLoopController;
  private lock: ExecutionLock;
  private dlq: DeadLetterQueue;

  constructor(protected ctx: Context) {
    this.lock = new ExecutionLock();
    this.dlq = new DeadLetterQueue();
    this.ingestor = new IngestorPlugin(ctx, {
      firecrawlApiKey: process.env.FIRECRAWL_API_KEY,
      firecrawlApiUrl: process.env.FIRECRAWL_API_URL || 'https://api.firecrawl.dev',
      allowTestFallback: process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_FALLBACKS === 'true',
    });
    this.publisher = new PublisherPlugin(ctx, {
      databaseUrl: process.env.DATABASE_URL,
      githubBranch: process.env.GITHUB_BRANCH || 'main',
      githubToken: process.env.GITHUB_TOKEN,
    });
    this.notifier = new HermesNotifierPlugin(ctx, {
      hermesApiUrl: process.env.HERMES_AGENT_API_URL || 'http://localhost:5055/webhook/step-completed',
      webhookUrl: process.env.NOTIFICATIONS_WEBHOOK_URL,
    });
    this.loopController = new VerificationLoopController({
      maxAttempts: parseInt(process.env.VERIFICATION_LOOP_MAX_ATTEMPTS || '3', 10),
    });
  }

  /** Próximo item pronto da pauta, pulando quarentena de falhas. */
  private selecionarItem(): { item: PautaItem | null; motivos: string[] } {
    const pauta = loadPauta();
    if (!pauta) {
      return { item: null, motivos: ['taxonomia/pauta.json não encontrado'] };
    }
    const motivos: string[] = [];
    // Seleção na ordem da pauta; item em quarentena é pulado com
    // registro (não bloqueia os próximos prontos).
    let restante = { ...pauta, itens: [...pauta.itens] };
    for (;;) {
      const selecao = selectNextPautaItem(restante);
      for (const r of selecao.rejeitados) {
        motivos.push(`${r.conceito} (${r.status}): ${r.motivos.join('; ')}`);
      }
      if (!selecao.item) return { item: null, motivos };
      if (this.dlq.isQuarantined(`pauta:${selecao.item.slug}`)) {
        motivos.push(`${selecao.item.conceito}: em quarentena por falhas repetidas (DLQ) — Arthur precisa olhar`);
        restante = { ...restante, itens: restante.itens.filter((i) => i.slug !== selecao.item!.slug) };
        continue;
      }
      return { item: selecao.item, motivos };
    }
  }

  /**
   * Job de ingestão (somente leitura): seleciona 1 item pronto e
   * guarda as fontes. Não lê GITHUB_TOKEN nem abre PR.
   */
  async runIngestao(): Promise<{ item: PautaItem | null; fontes?: FonteIngerida[] }> {
    const { item, motivos } = this.selecionarItem();
    fs.mkdirSync(path.dirname(SELECIONADO_PATH), { recursive: true });
    if (!item) {
      console.log('📭 [Redação]: nenhum item de pauta pronto nesta rodada.');
      for (const m of motivos) console.log(`   - ${m}`);
      fs.writeFileSync(SELECIONADO_PATH, JSON.stringify({ slug: null, motivos }, null, 2) + '\n');
      return { item: null };
    }
    console.log(`📋 [Redação]: pauta do dia — "${item.conceito}" (${item.dominio}/${item.subdominio})`);
    console.log(`   Pergunta: ${item.pergunta}`);
    const { fontes } = await ingerirFontesDaPauta(item, {
      scrapeFn: async (url) => (await this.ingestor.ingestWeb(url)).document,
    });
    fs.writeFileSync(
      SELECIONADO_PATH,
      JSON.stringify({ slug: item.slug, conceito: item.conceito }, null, 2) + '\n'
    );
    return { item, fontes };
  }

  private itemSelecionado(): PautaItem | null {
    const pauta = loadPauta();
    if (!pauta) return null;
    if (fs.existsSync(SELECIONADO_PATH)) {
      try {
        const sel = JSON.parse(fs.readFileSync(SELECIONADO_PATH, 'utf-8'));
        if (!sel.slug) return null;
        return pauta.itens.find((i) => i.slug === sel.slug) ?? null;
      } catch {
        /* cai para seleção direta */
      }
    }
    return this.selecionarItem().item;
  }

  /**
   * Job de redação (escrita): teto de PRs → afirmações → redação →
   * verificação → PR. Não lê a web: consome o staging da ingestão.
   */
  async runRedacao(fontesPreIngeridas?: FonteIngerida[]): Promise<void> {
    if (!this.lock.acquire()) {
      console.warn('⚠️ [Redação]: instância concorrente ativa; encerrando.');
      return;
    }
    const cleanup = () => this.lock.release();
    process.once('SIGINT', () => { cleanup(); process.exit(0); });
    process.once('SIGTERM', () => { cleanup(); process.exit(0); });
    process.once('exit', cleanup);

    const outcomes: BatchCandidateOutcome[] = [];
    const persistence: BatchStatePersistence = { committed: false, pushed: false };
    const persistNow = async () => {
      try {
        const persisted = await this.publisher.persistQueueState();
        if (persisted.committed) {
          persistence.committed = true;
          persistence.pushed = persisted.pushed;
          persistence.commitHash = persisted.commitHash;
        }
      } catch (err: any) {
        persistence.error = err.message;
        console.error(`🚨 [Redação]: falha ao persistir estado: ${err.message}`);
      }
    };

    try {
      const item = this.itemSelecionado();
      if (!item) {
        console.log('📭 [Redação]: nenhum item selecionado (pauta sem item pronto); rodada encerrada sem PR.');
        outcomes.push({
          conceptName: '(sem pauta pronta)',
          url: '',
          sourceId: 'pauta',
          success: false,
          deferred: true,
          errors: ['nenhum item com pergunta + fontes + nota do curador pronto na pauta'],
        });
        return;
      }

      // Teto de PRs ANTES de gastar LLM: sem confirmação, não abre.
      const teto = await podeAbrirPrDeVerbete({});
      console.log(`🔀 [Redação]: teto de PRs — ${teto.motivo}`);
      if (!teto.podeAbrir) {
        outcomes.push({
          conceptName: item.conceito,
          url: item.fonte_primaria?.url || item.fonte_secundaria?.url || '',
          sourceId: 'pauta',
          success: false,
          deferred: true,
          errors: [teto.motivo],
        });
        return;
      }

      // Orçamento de LLM: perto do teto interno, menos tentativas;
      // no teto, adia a rodada inteira sem gastar chamada.
      const ledger = getUsageLedger();
      const chainOf = (baseUrl: string, model: string) => {
        const reserve = model === 'gemini-3.5-flash' ? 'gemini-3.5-flash-lite'
          : model === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash' : null;
        return reserve ? [{ baseUrl, model }, { baseUrl, model: reserve }] : [{ baseUrl, model }];
      };
      const plan = adaptBatchPlan({
        requestedBatch: 1,
        requestedMaxAttempts: parseInt(process.env.VERIFICATION_LOOP_MAX_ATTEMPTS || '3', 10),
        worstLlmRatio: ledger.llmChainRatio([
          chainOf(process.env.LEXICOGRAPHER_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai', process.env.LEXICOGRAPHER_MODEL || 'gemini-3.5-flash-lite'),
          chainOf(process.env.ACADEMIC_AUDITOR_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai', process.env.ACADEMIC_AUDITOR_MODEL || 'gemini-3.5-flash-lite'),
        ]),
      });
      for (const note of plan.notes) console.log(`🛡️ [Redação - Adaptação]: ${note}`);
      if (plan.deferred) {
        outcomes.push({
          conceptName: item.conceito,
          url: '',
          sourceId: 'adaptacao',
          success: false,
          deferred: true,
          errors: plan.notes,
        });
        return;
      }
      this.loopController.setMaxAttempts(plan.maxAttempts);

      const fontes = fontesPreIngeridas ?? lerFontesDoStaging(item);
      const resultado = await this.loopController.runLoop({ item, fontes });

      const pr = await abrirPrDoVerbete({
        item,
        frontmatter: resultado.frontmatter,
        markdown: resultado.finalMarkdown,
        afirmacoesJson: renderAfirmacoesJson(item, resultado.afirmacoes),
        relatorioMarkdown: resultado.relatorioMarkdown,
      });

      outcomes.push({
        conceptName: item.conceito,
        url: pr.url,
        sourceId: 'pauta',
        success: true,
        errors: [],
        commitHash: pr.commitHash,
      });
      console.log(`🎉 [Redação]: PR #${pr.numero} aberto para Arthur revisar: ${pr.url}`);
      await this.notifier.notify({
        publishResult: {
          success: true,
          filePath: pr.verbetePath,
          commitHash: pr.commitHash,
          commitMessage: `PR #${pr.numero}: ${item.conceito}`,
          pushed: true,
          vectorUpdated: false,
          chunksIndexed: 0,
          staticSiteSynced: false,
          publishedAt: new Date().toISOString(),
        },
        frontmatter: resultado.frontmatter,
        attemptsUsed: resultado.attemptsUsed,
        academicAnchors: [],
      }).catch((err: any) => console.warn(`[Notificação]: ${err.message}`));
    } catch (err: any) {
      const item = this.itemSelecionado();
      if (isDeferredError(err)) {
        console.warn(`⏸️ [Redação]: rodada adiada (${err.scope}): ${err.message}`);
        outcomes.push({
          conceptName: item?.conceito || '(adiado)',
          url: '',
          sourceId: 'adaptacao',
          success: false,
          deferred: true,
          errors: [err.message],
        });
      } else {
        console.error(`❌ [Redação]: falha: ${err.message}`);
        let dlqInfo: { attempts: number; quarantined: boolean } | undefined;
        if (item) {
          dlqInfo = this.dlq.recordFailure(`pauta:${item.slug}`, 'pauta', err.message);
          if (isFonteInvalida(err)) {
            console.error('   Fonte inválida: Arthur precisa trocar a fonte na pauta (sem LLM gasto).');
          }
        }
        outcomes.push({
          conceptName: item?.conceito || '(falha)',
          url: item?.fonte_primaria?.url || '',
          sourceId: 'pauta',
          success: false,
          errors: [err.message],
          dlqAttempts: dlqInfo?.attempts,
          quarantined: dlqInfo?.quarantined,
        });
      }
    } finally {
      writeHealthReport(outcomes);
      await raiseFailureAlert(outcomes);
      await persistNow();
      writeGithubStepSummary(formatBatchSummary(outcomes, persistence));
      cleanup();
    }

    const falhouDeVerdade = outcomes.some((o) => !o.success && !o.deferred);
    if (falhouDeVerdade) {
      throw new Error('[Redação]: rodada falhou (ver resumo); item continua na pauta para correção.');
    }
    if (persistence.error) {
      throw new Error(`[Redação]: estado não persistido: ${persistence.error}`);
    }
  }

  /** Ingestão + redação em sequência (local/manual). */
  async runBatchCurator(): Promise<void> {
    console.log('\n======================================================');
    console.log('📰 [Redação Grimoar]: rodada diária (lote de 1, publicação via PR)');
    console.log('======================================================\n');
    const { item, fontes } = await this.runIngestao();
    if (!item) {
      writeHealthReport([]);
      return;
    }
    await this.runRedacao(fontes);
  }
}

export const ctx = new Context();
ctx.plugin(ingestorPlugin);
ctx.plugin(synthesizerPlugin);
ctx.plugin(academicValidatorPlugin);
ctx.plugin(publisherPlugin);
ctx.plugin(hermesNotifierPlugin);

ctx.plugin((ctx) => {
  const orchestrator = new GrimoarOrchestrator(ctx);
  console.log('⚡ [Redação Grimoar]: orquestrador operacional (pauta → PR, editor Arthur).');

  const modo = process.argv.includes('--ingestao')
    ? 'ingestao'
    : process.argv.includes('--redacao')
      ? 'redacao'
      : process.argv.includes('--batch') || process.env.CURATOR_BATCH === 'true'
        ? 'batch'
        : null;

  if (modo === 'ingestao') {
    orchestrator.runIngestao().catch((err) => {
      console.error('❌ Erro na ingestão:', err);
      process.exit(1);
    });
  } else if (modo === 'redacao') {
    orchestrator.runRedacao().catch((err) => {
      console.error('❌ Erro na redação:', err);
      process.exit(1);
    });
  } else if (modo === 'batch') {
    orchestrator.runBatchCurator().catch((err) => {
      console.error('❌ Erro na rodada da redação:', err);
      process.exit(1);
    });
  } else if (process.env.NODE_ENV !== 'test') {
    console.log(
      'Uso: npm run curator:batch (rodada completa) | curator:ingestao (só fontes, sem token) | curator:redacao (staging → PR). ' +
        'A entrada é taxonomia/pauta.json; não há modo autônomo nem varredura de fontes.'
    );
  }
});
