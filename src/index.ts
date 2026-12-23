import { Context } from '@deepseek-ai/cordis';
import dotenv from 'dotenv';
import ingestorPlugin, { IngestorPlugin } from './plugins/plugin-ingestor/index.js';
import synthesizerPlugin, { SynthesizerPlugin } from './plugins/plugin-synthesizer/index.js';
import academicValidatorPlugin, { AcademicValidatorPlugin } from './plugins/plugin-academic-validator/index.js';
import publisherPlugin, { PublisherPlugin } from './plugins/plugin-publisher/index.js';
import hermesNotifierPlugin, { HermesNotifierPlugin } from './plugins/plugin-hermes-notifier/index.js';
import { VerificationLoopController } from './plugins/verification-loop.js';
import { PipelineExecutionResult } from './types/index.js';
import { ExecutionLock } from './utils/lock.js';
import { withExponentialBackoff } from './utils/retry.js';
import { ProcessedUrlsTracker } from './utils/url-tracker.js';
import {
  BatchCandidateOutcome,
  BatchStatePersistence,
  allCandidatesFailed,
  formatBatchSummary,
  writeGithubStepSummary,
} from './utils/batch-report.js';
import { writeHealthReport, raiseFailureAlert } from './utils/observability.js';
import { adaptBatchPlan, getUsageLedger, isDeferredError, isRobotsDisallowed } from './utils/resiliencia.js';
import { forceFilaDomain, ExpectedDomain } from './utils/fila.js';
import { applyDeterministicMetadata, assertPublishable, isFixtureUrl } from './utils/publicacao.js';

dotenv.config();

/**
 * Orquestrador DeepSeek Harness (Cordis Framework) — Design Grimoar
 * Configurado com clientes HTTP reais para todas as etapas produtivas.
 */
export const ctx = new Context();

export class GrimoarOrchestrator {
  private ingestor: IngestorPlugin;
  private synthesizer: SynthesizerPlugin;
  private validator: AcademicValidatorPlugin;
  private publisher: PublisherPlugin;
  private notifier: HermesNotifierPlugin;
  private loopController: VerificationLoopController;
  private lock: ExecutionLock;

  constructor(protected ctx: Context) {
    this.lock = new ExecutionLock();
    // 1. Ingestor: Firecrawl MCP / REST + VibeVoice ASR + pgvector + Modo Furtivo (Rate Limit 2-3 verbetes/h)
    this.ingestor = new IngestorPlugin(ctx, {
      similarityThreshold: parseFloat(process.env.SIMILARITY_THRESHOLD || '0.82'),
      databaseUrl: process.env.DATABASE_URL,
      firecrawlApiKey: process.env.FIRECRAWL_API_KEY,
      firecrawlApiUrl: process.env.FIRECRAWL_API_URL || 'https://api.firecrawl.dev',
      stealthMode: process.env.STEALTH_MODE !== 'false',
      minJitterMinutes: parseInt(process.env.STEALTH_MIN_MINUTES || '15', 10),
      maxJitterMinutes: parseInt(process.env.STEALTH_MAX_MINUTES || '40', 10),
      allowTestFallback: process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_FALLBACKS === 'true',
    });

    // 2. Synthesizer (Lexicógrafo - Generator): Leitura dinâmica do .env
    this.synthesizer = new SynthesizerPlugin(ctx, {
      promptPath: process.env.LEXICOGRAPHER_PROMPT_PATH || 'prompts/step2-lexicographer.md',
      apiKey: process.env.LEXICOGRAPHER_API_KEY || process.env.DEEPSEEK_API_KEY || process.env.OPENAI_API_KEY,
      baseUrl:
        process.env.LEXICOGRAPHER_BASE_URL ||
        process.env.DEEPSEEK_BASE_URL ||
        (process.env.DEEPSEEK_API_KEY ? 'https://api.deepseek.com' : 'https://api.openai.com/v1'),
      model:
        process.env.LEXICOGRAPHER_MODEL ||
        process.env.DEEPSEEK_MODEL ||
        (process.env.DEEPSEEK_API_KEY ? 'deepseek-chat' : 'gpt-4o'),
      temperature: parseFloat(process.env.LEXICOGRAPHER_TEMPERATURE || '0.2'),
    });

    // 3. Academic Validator (Auditor - Verifier): Chamada isolada e independente
    this.validator = new AcademicValidatorPlugin(ctx, {
      promptPath: process.env.ACADEMIC_AUDITOR_PROMPT_PATH || 'prompts/step3-academic-auditor.md',
      apiKey:
        process.env.ACADEMIC_AUDITOR_API_KEY ||
        process.env.OPENAI_API_KEY ||
        process.env.DEEPSEEK_API_KEY,
      baseUrl:
        process.env.ACADEMIC_AUDITOR_BASE_URL ||
        process.env.OPENAI_BASE_URL ||
        (process.env.OPENAI_API_KEY ? 'https://api.openai.com/v1' : 'https://api.deepseek.com'),
      model:
        process.env.ACADEMIC_AUDITOR_MODEL ||
        process.env.OPENAI_MODEL ||
        (process.env.OPENAI_API_KEY ? 'gpt-4o' : 'deepseek-reasoner'),
      temperature: parseFloat(process.env.ACADEMIC_AUDITOR_TEMPERATURE || '0.1'),
    });

    // 4. Publisher (Git, pgvector e Front-end Estático): Operações atômicas no repositório
    this.publisher = new PublisherPlugin(ctx, {
      databaseUrl: process.env.DATABASE_URL,
      staticSiteContentDir: process.env.STATIC_SITE_CONTENT_DIR || 'docs/src/content/docs',
      githubBranch: process.env.GITHUB_BRANCH || 'main',
      githubToken: process.env.GITHUB_TOKEN,
    });

    // 5. Hermes Notifier: API / Webhook do Hermes Agent para push no dispositivo
    this.notifier = new HermesNotifierPlugin(ctx, {
      hermesApiUrl: process.env.HERMES_AGENT_API_URL || 'http://localhost:5055/webhook/step-completed',
      webhookUrl: process.env.NOTIFICATIONS_WEBHOOK_URL,
    });

    // Controlador do Loop de Verificação (Lexicógrafo -> Auditor -> Zod) com limite estrito
    const maxAttempts = parseInt(process.env.VERIFICATION_LOOP_MAX_ATTEMPTS || '3', 10);
    this.loopController = new VerificationLoopController({
      maxAttempts,
      synthesizer: this.synthesizer.service,
      validator: this.validator.service,
    });
  }

  /**
   * Execução do Pipeline Canônico Completo de 5 Etapas:
   * 1. Ingestão Web/Áudio Determinística + Sanitização Prompt Injection
   * 2. Roteamento Semântico (pgvector >= 0.82 MERGE vs CREATE)
   * 3. Loop de Verificação (Lexicógrafo -> Auditor Acadêmico -> Zod Hard Gate com retries)
   * 4. Publicação Atômica (Git commit/push + pgvector update + AppFlowy sync)
   * 5. Confirmação do Hash e Notificação Hermes Agent para dispositivo
   */
  async processContentToVerbete(urlOrSource: string, isAudio: boolean = false, expected?: ExpectedDomain): Promise<PipelineExecutionResult & { commitHash?: string }> {
    if (!isAudio && isFixtureUrl(urlOrSource)) {
      return { success: false, stage: 1, errors: [`Fonte de fixture bloqueada antes da ingestão: ${urlOrSource}`] };
    }
    console.log(`\n======================================================`);
    console.log(`🚀 Iniciando Pipeline Design Grimoar para: ${urlOrSource}`);
    console.log(`======================================================\n`);

    // ETAPA 1: Ingestão Determinística (plugin-ingestor com Firecrawl MCP / VibeVoice ASR + Sanitização)
    let contentToProcess = '';
    let routingMode: 'CREATE' | 'MERGE' = 'CREATE';
    let currentVerbete: string | undefined = undefined;

    if (isAudio) {
      console.log(`[Etapa 1]: Ingestão de áudio via VibeVoice ASR (0.5B)...`);
      const { transcript, route } = await withExponentialBackoff(
        () => this.ingestor.ingestUXPodcast(urlOrSource),
        { maxRetries: 2, initialDelayMs: 3000, shouldRetry: (err: any) => !isDeferredError(err) && !isRobotsDisallowed(err) },
        `Ingestão Áudio (${urlOrSource})`
      );
      contentToProcess = transcript.sanitizedTranscript;
      routingMode = route.mode;
      currentVerbete = route.currentVerbete;
    } else {
      console.log(`[Etapa 1]: Ingestão web via Firecrawl MCP com Sanitização de Injeção...`);
      const { document, route } = await withExponentialBackoff(
        () => this.ingestor.ingestWeb(urlOrSource),
        { maxRetries: 2, initialDelayMs: 3000, shouldRetry: (err: any) => !isDeferredError(err) && !isRobotsDisallowed(err) },
        `Ingestão Web (${urlOrSource})`
      );
      contentToProcess = document.sanitizedContent;
      routingMode = route.mode;
      currentVerbete = route.currentVerbete;
    }

    if (!contentToProcess) {
      return {
        success: false,
        stage: 1,
        errors: ['Conteúdo raspado/transcrito está vazio após sanitização.'],
      };
    }

    console.log(`\n[Etapa 1 - Roteador Semântico]: Modo selecionado: [${routingMode}]`);

    // ETAPAS 2, 3 e 4: Loop de Verificação (Lexicógrafo -> Auditor Acadêmico -> Zod Schema)
    // Se o Auditor reprovar ou o Zod apontar erro, reenvia automaticamente (máx. 3 tentativas)
    let loopResult;
    try {
      loopResult = await this.loopController.runLoop({
        mode: routingMode,
        sourceContent: contentToProcess,
        currentVerbete,
        expectedTitle: expected?.conceito,
        sourceUrl: isAudio ? undefined : urlOrSource,
      });
    } catch (err: any) {
      if (isDeferredError(err)) throw err;
      return {
        success: false,
        stage: 3,
        errors: [err.message],
      };
    }

    // Domínio da fila é a verdade editorial: o LLM não decide onde o
    // verbete mora (incidente 23/12/2026 — tudo caía no domínio 02).
    const forced = forceFilaDomain(loopResult.finalMarkdown, loopResult.frontmatter, expected);
    if (forced.changed) {
      console.log(
        `📚 [Fila]: Domínio forçado para ${forced.frontmatter.domain}/${forced.frontmatter.subdomain} ` +
          `(LLM havia retornado ${loopResult.frontmatter.domain}/${loopResult.frontmatter.subdomain}).`
      );
      loopResult = { ...loopResult, frontmatter: forced.frontmatter, finalMarkdown: forced.markdown };
    }

    // Metadados determinísticos: datas, fonte ingerida e auditoria são
    // gravados pelo código, nunca pelo LLM (23/12/2026).
    const stamped = applyDeterministicMetadata(loopResult.finalMarkdown, loopResult.frontmatter, {
      sourceUrl: urlOrSource,
      sourceTitle: expected?.conceito || loopResult.frontmatter.title,
      auditAnchors: loopResult.auditResult.academic_anchor_added,
      claimsAudited: loopResult.auditResult.claims_audited,
      attemptsUsed: loopResult.attemptsUsed,
    });
    loopResult = { ...loopResult, frontmatter: stamped.frontmatter, finalMarkdown: stamped.markdown };
    assertPublishable(loopResult.frontmatter, { conceito: expected?.conceito, sourceUrl: isAudio ? undefined : urlOrSource });

    // ETAPA 5: Publicação Atômica (Git Commit/Push + Atualização Vetorial no pgvector + AppFlowy Sync)
    console.log(`\n[Etapa 5]: Executando publicação atômica via plugin-publisher...`);
    const publishResult = await this.publisher.publish(loopResult.frontmatter, loopResult.finalMarkdown);

    if (!publishResult.commitHash) {
      return {
        success: false,
        stage: 5,
        errors: ['Falha crítica: hash de commit não confirmado no Git.'],
      };
    }

    // ETAPA FINAL: Confirmação do Hash e Notificação via Hermes Agent para o dispositivo
    console.log(`\n[Notificação Hermes Agent]: Confirmando hash ${publishResult.commitHash} e notificando dispositivo...`);
    await this.notifier.notify({
      publishResult,
      frontmatter: loopResult.frontmatter,
      attemptsUsed: loopResult.attemptsUsed,
      academicAnchors: loopResult.auditResult.academic_anchor_added,
    });

    return {
      success: true,
      stage: 5,
      verbetePath: publishResult.filePath,
      frontmatter: loopResult.frontmatter,
      commitHash: publishResult.commitHash,
    };
  }

  /**
   * Executa uma fila de fontes ou verbetes em modo furtivo com limite de taxa conservador (2 a 3 verbetes por hora).
   * Aplica atrasos aleatórios com jitter de 15 a 40 minutos entre cada requisição web/ASR.
   */
  async processQueue(
    sources: Array<string | { urlOrSource: string; isAudio?: boolean }>,
    options?: { bypassStealth?: boolean }
  ): Promise<Array<PipelineExecutionResult & { commitHash?: string }>> {
    console.log(`\n======================================================`);
    console.log(`🚦 Iniciando Fila de Execução Furtiva (${sources.length} itens)`);
    console.log(`🛡️ Rate Limit: 2 a 3 verbetes/hora | Jitter: 15 a 40 minutos`);
    console.log(`======================================================\n`);

    const results: Array<PipelineExecutionResult & { commitHash?: string }> = [];

    for (let i = 0; i < sources.length; i++) {
      const item = sources[i];
      const url = typeof item === 'string' ? item : item.urlOrSource;
      const isAudio = typeof item === 'string' ? item === 'uxpodcast' : Boolean(item.isAudio);

      // Aplica o atraso furtivo para o segundo item em diante
      if (i > 0 && !options?.bypassStealth && process.env.STEALTH_MODE !== 'false') {
        await this.ingestor.applyStealthDelay();
      }

      try {
        const res = await this.processContentToVerbete(url, isAudio);
        results.push(res);
      } catch (err: any) {
        console.error(`❌ Erro no processamento do item "${url}":`, err.message);
        results.push({
          success: false,
          stage: 1,
          errors: [err.message],
        });
      }
    }

    return results;
  }

  /**
   * Inicia a varredura autônoma contínua do Design Grimoar com lock determinístico e bootstrap vetorial.
   * Percorre ciclicamente as 7 fontes web canônicas e o UXPodcast com rate limit furtivo (15 a 40 min de jitter).
   */
  async startAutonomousScanner(): Promise<void> {
    if (!this.lock.acquire()) {
      console.warn('⚠️ [Varredura Autônoma]: Instância paralela já ativa. Encerrando chamada concorrente.');
      return;
    }

    const cleanup = () => {
      this.lock.release();
    };
    process.once('SIGINT', () => { cleanup(); process.exit(0); });
    process.once('SIGTERM', () => { cleanup(); process.exit(0); });
    process.once('exit', () => { cleanup(); });

    console.log(`\n======================================================`);
    console.log(`🌌 [Design Grimoar]: Varredura Autônoma Iniciada em Segundo Plano`);
    console.log(`🛡️ Rate Limit: 2 a 3 verbetes/hora | Jitter: 15 a 40 minutos`);
    console.log(`🌐 Fontes Monitoradas: 7 fontes web + UXPodcast ASR`);
    console.log(`======================================================\n`);

    // Cold Start: Bootstrap e backfill de verbetes pré-existentes na taxonomia para o pgvector
    try {
      await this.publisher.bootstrapExistingVerbetes('taxonomia');
    } catch (bootErr: any) {
      console.warn(`[Cold Start]: Aviso durante bootstrap vetorial: ${bootErr.message}`);
    }

    const canonicalQueue = [
      'nngroup',
      'ixdf',
      'lawsofux',
      'apple-hig',
      'material-design',
      'ux-collective',
      'design-systems-repo',
      'uxpodcast',
    ];

    while (true) {
      console.log(`\n[${new Date().toISOString()}] 🔍 Iniciando ciclo de varredura autônoma...`);
      try {
        await this.processQueue(canonicalQueue);
        console.log(`[${new Date().toISOString()}] ✅ Ciclo de varredura concluído com sucesso.`);
      } catch (err: any) {
        console.error(`[${new Date().toISOString()}] ⚠️ Erro no ciclo de varredura:`, err.message);
      }

      const restMinutes = 60;
      console.log(`💤 [Varredura]: Aguardando ${restMinutes} minutos para a próxima rodada de varredura...`);
      await new Promise((resolve) => setTimeout(resolve, restMinutes * 60 * 1000));
    }
  }

  /**
   * Executa uma rodada em lote para o GitHub Actions Autonomous Curator.
   * - Faz o bootstrap dos verbetes existentes da taxonomia no pgvector (Cold Start)
   * - Rastreia e avança de forma inédita pelas 8 fontes canônicas
   * - Aplica atraso randômico inicial (1 a 3 min) para simular navegação humana
   * - Limite estrito de 1 a 2 verbetes por lote para estabilidade e respeito a timeouts
   */
  async runBatchCurator(options?: { maxVerbetes?: number; initialJitter?: boolean }): Promise<void> {
    const maxVerbetes = Math.max(1, options?.maxVerbetes ?? parseInt(process.env.BATCH_SIZE || '1', 10));
    const initialJitter = options?.initialJitter ?? (process.env.INITIAL_JITTER !== 'false');

    if (!this.lock.acquire()) {
      console.warn('⚠️ [Curator Batch]: Instância concorrente já ativa. Encerrando execução.');
      return;
    }

    const cleanup = () => {
      this.lock.release();
    };
    process.once('SIGINT', () => { cleanup(); process.exit(0); });
    process.once('SIGTERM', () => { cleanup(); process.exit(0); });
    process.once('exit', () => { cleanup(); });

    console.log(`\n======================================================`);
    console.log(`🤖 [Autonomous Curator]: Rodada em Lote (Teto: ${maxVerbetes} verbete(s))`);
    console.log(`======================================================\n`);

    // 1. Cold Start: Bootstrap dos verbetes existentes da taxonomia para o pgvector
    try {
      await this.publisher.bootstrapExistingVerbetes('taxonomia');
    } catch (bootErr: any) {
      console.warn(`[Cold Start]: Aviso durante bootstrap vetorial: ${bootErr.message}`);
    }

    // 2. Rastreador de URLs processadas (memória persistente no Git)
    const tracker = new ProcessedUrlsTracker();
    console.log(`[UrlTracker]: ${tracker.getProcessedCount()} URLs previamente processadas no histórico.`);

    // 3. Atraso randômico inicial de 1 a 3 minutos para simular navegação humana (Anti-WAF)
    // No ambiente de nuvem do GitHub Actions (CI=true), desativa atrasos para processamento imediato
    const isCI = process.env.CI === 'true';
    if (initialJitter && !isCI && process.env.NODE_ENV !== 'test' && process.env.BYPASS_STEALTH_DELAY !== 'true') {
      const minSec = 60;
      const maxSec = 180;
      const delaySec = Math.floor(Math.random() * (maxSec - minSec + 1)) + minSec;
      console.log(`⏳ [Curator Batch]: Aguardando jitter inicial de ${delaySec}s (${(delaySec / 60).toFixed(1)} min)...`);
      await new Promise((resolve) => setTimeout(resolve, delaySec * 1000));
    } else if (isCI) {
      console.log('⚡ [Curator Batch - CI]: Ambiente de nuvem (CI=true) detectado. Jitter inicial desativado para processamento imediato.');
    }

    // 4. Plano adaptativo da rodada: orçamento interno de LLM manda no
    // ritmo. Perto do teto, lote e tentativas de verificação encolhem;
    // no teto, a rodada adia inteira (verde, sem alerta, sem gastar
    // chamada) em vez de bater no limite do provedor. O cron de 20 min
    // são 72 janelas/dia — a adaptação, não o cron, decide quantas usam.
    const ledger = getUsageLedger();
    // Cadeias por papel (principal + modelo reserva do mesmo provedor):
    // o plano usa o modelo menos usado de cada cadeia, porque a chamada
    // cai para a reserva quando o principal esgota o orçamento interno
    // (flash 12/dia cheio não adia a rodada com flash-lite livre).
    const chainOf = (baseUrl: string, model: string) => {
      const reserve = model === 'gemini-3.5-flash' ? 'gemini-3.5-flash-lite'
        : model === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash' : null;
      return reserve ? [{ baseUrl, model }, { baseUrl, model: reserve }] : [{ baseUrl, model }];
    };
    const roleChains = [
      chainOf(process.env.LEXICOGRAPHER_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai', process.env.LEXICOGRAPHER_MODEL || 'gemini-3.5-flash-lite'),
      chainOf(process.env.ACADEMIC_AUDITOR_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai', process.env.ACADEMIC_AUDITOR_MODEL || 'gemini-3.5-flash-lite'),
    ];
    const plan = adaptBatchPlan({
      requestedBatch: maxVerbetes,
      requestedMaxAttempts: parseInt(process.env.VERIFICATION_LOOP_MAX_ATTEMPTS || '3', 10),
      worstLlmRatio: ledger.llmChainRatio(roleChains),
    });
    for (const note of plan.notes) console.log(`🛡️ [Curator Batch - Adaptação]: ${note}`);
    this.loopController.setMaxAttempts(plan.maxAttempts);

    // Deadline interno bem abaixo do timeout do job (30 min no workflow):
    // a rodada sempre termina por decisão própria, com estado persistido,
    // nunca morta no meio pelo Actions.
    const deadlineMs = Date.now() + parseInt(process.env.CURATOR_DEADLINE_MINUTES || '22', 10) * 60_000;

    // 5. Pool de candidatos maior que o lote: um candidato que falha ou
    // adia NUNCA bloqueia a fila — tenta o próximo até completar o lote
    // ou esgotar o pool (teto de tentativas protege orçamento/tempo).
    const poolExtra = parseInt(process.env.CURATOR_CANDIDATE_POOL_EXTRA || '4', 10);
    const candidates = plan.deferred ? [] : tracker.getNextUnprocessedBatch(plan.batchSize + poolExtra);
    const outcomes: BatchCandidateOutcome[] = [];
    let successes = 0;

    const persistence: BatchStatePersistence = { committed: false, pushed: false };
    const persistNow = async (when: string) => {
      try {
        const persisted = await this.publisher.persistQueueState();
        if (persisted.committed) {
          persistence.committed = true;
          persistence.pushed = persisted.pushed;
          persistence.commitHash = persisted.commitHash;
        }
      } catch (persistErr: any) {
        persistence.error = persistErr.message;
        console.error(`🚨 [Curator Batch]: FALHA AO PERSISTIR O ESTADO (${when}): ${persistErr.message}`);
      }
    };

    if (plan.deferred) {
      console.log('⏸️ [Curator Batch]: Rodada adiada pela adaptação de orçamento; nenhum candidato tentado, nada gasto.');
      outcomes.push({
        conceptName: '(rodada adiada)',
        url: '',
        sourceId: 'adaptacao',
        success: false,
        deferred: true,
        errors: plan.notes,
      });
    } else if (candidates.length === 0) {
      console.log('🎉 [Curator Batch]: Todas as URLs da fila canônica já foram processadas!');
    } else {
      console.log(`📋 [Curator Batch]: Pool de ${candidates.length} candidato(s) para lote de ${plan.batchSize}:`);
      candidates.forEach((c, idx) => console.log(`   ${idx + 1}. [${c.sourceId}] ${c.conceptName} (${c.url})`));

      for (let i = 0; i < candidates.length && successes < plan.batchSize; i++) {
        const candidate = candidates[i];
        if (Date.now() > deadlineMs) {
          console.warn('⏸️ [Curator Batch]: Deadline interno atingido; encerrando a rodada com estado persistido e o resto volta na próxima janela.');
          outcomes.push({
            conceptName: candidate.conceptName,
            url: candidate.url,
            sourceId: candidate.sourceId,
            success: false,
            deferred: true,
            errors: ['deadline interno da rodada atingido; candidato adiado sem quarentena'],
          });
          break;
        }
        if (i > 0 && successes > 0 && process.env.STEALTH_MODE !== 'false') {
          // Jitter furtivo (15–40 min) reconciliado com o deadline de
          // 22 min: espera no máximo o que sobra reservando 10 min para
          // processar; sem folga, encerra a rodada e o resto volta na
          // próxima janela do cron (que já espaça as rodadas).
          const reserveMs = 10 * 60_000;
          const capMinutes = Math.floor((deadlineMs - reserveMs - Date.now()) / 60_000);
          if (capMinutes < 1) {
            console.warn('⏸️ [Curator Batch]: Sem folga para jitter + processamento dentro do deadline; encerrando a rodada.');
            outcomes.push({
              conceptName: candidate.conceptName, url: candidate.url, sourceId: candidate.sourceId,
              success: false, deferred: true,
              errors: ['jitter furtivo não cabe no deadline da rodada; candidato adiado sem quarentena'],
            });
            break;
          }
          await this.ingestor.applyStealthDelay({ maxMinutes: capMinutes });
        }

        console.log(`\n▶️ Processando candidato ${i + 1}/${candidates.length} (lote ${successes}/${plan.batchSize}): "${candidate.conceptName}"...`);
        try {
          const result = await this.processContentToVerbete(candidate.url, Boolean(candidate.isAudio), {
              dominio: candidate.expectedDomain,
              subdominio: candidate.expectedSubdomain,
              conceito: candidate.conceptName,
            });
          if (result.success) {
            tracker.markAsProcessed(
              candidate.url,
              result.frontmatter?.slug,
              result.frontmatter?.title,
              candidate.sourceId
            );
            successes++;
            console.log(`✅ [Curator Batch]: Verbete "${candidate.conceptName}" processado e publicado com sucesso!`);
            outcomes.push({
              conceptName: candidate.conceptName,
              url: candidate.url,
              sourceId: candidate.sourceId,
              success: true,
              errors: [],
              commitHash: result.commitHash,
            });
          } else {
            const errDetail = result.errors?.join('; ') || 'Erro não especificado';
            console.error(`❌ [Curator Batch]: Falha ao processar "${candidate.conceptName}":`, result.errors);
            const dlq = tracker.dlq.recordFailure(tracker.quarantineKeyFor(candidate), candidate.sourceId, errDetail);
            outcomes.push({
              conceptName: candidate.conceptName,
              url: candidate.url,
              sourceId: candidate.sourceId,
              success: false,
              stage: result.stage,
              errors: result.errors?.length ? result.errors : [errDetail],
              dlqAttempts: dlq.attempts,
              quarantined: dlq.quarantined,
            });
            console.log('↪️ [Curator Batch]: Fila não bloqueia: tentando o próximo candidato do pool.');
          }
        } catch (err: any) {
          if (isDeferredError(err)) {
            // Adaptação funcionando: sem DLQ, sem alerta, sem vermelho.
            console.warn(`⏸️ [Curator Batch]: "${candidate.conceptName}" adiado (${err.scope}): ${err.message}`);
            outcomes.push({
              conceptName: candidate.conceptName,
              url: candidate.url,
              sourceId: candidate.sourceId,
              success: false,
              deferred: true,
              errors: [err.message],
            });
            await persistNow(`adiamento de ${candidate.conceptName}`);
            if (err.scope === 'global') {
              console.log('⏸️ [Curator Batch]: Adiamento global (infra compartilhada); encerrar a rodada em vez de gastar o mesmo recurso no próximo candidato.');
              break;
            }
            continue;
          }
          console.error(`❌ [Curator Batch]: Erro ao processar "${candidate.conceptName}":`, err.message);
          const dlq = tracker.dlq.recordFailure(tracker.quarantineKeyFor(candidate), candidate.sourceId, err.message);
          outcomes.push({
            conceptName: candidate.conceptName,
            url: candidate.url,
            sourceId: candidate.sourceId,
            success: false,
            errors: [err.message],
            dlqAttempts: dlq.attempts,
            quarantined: dlq.quarantined,
          });
          console.log('↪️ [Curator Batch]: Fila não bloqueia: tentando o próximo candidato do pool.');
        }
        // Estado persistido a cada candidato: job morto no meio não
        // perde DLQ/tracker/orçamento nem repete o mesmo erro em loop.
        await persistNow(`candidato ${candidate.conceptName}`);
      }
    }

    // 6. Observabilidade: relatório sempre; alerta só para falha de
    // verdade (adiamento adaptativo não alerta) e com cooldown.
    writeHealthReport(outcomes);
    await raiseFailureAlert(outcomes);

    // 7. Persistir o estado final SEMPRE (sucesso, falha ou adiamento).
    await persistNow('fim da rodada');

    // 8. Resumo da rodada no GitHub Actions.
    writeGithubStepSummary(formatBatchSummary(outcomes, persistence));

    cleanup();

    // 9. Falha visível só quando a adaptação esgotou: todos falharam de
    // verdade (nenhum publicado, nenhum adiado) ou estado não persistido.
    if (allCandidatesFailed(outcomes)) {
      const names = outcomes.map((o) => o.conceptName).join(', ');
      throw new Error(
        `[Curator Batch]: Nenhum candidato foi publicado nesta rodada (${names}). ` +
          'Veja o resumo da execução para o erro detalhado; a falha foi registrada na DLQ.'
      );
    }
    if (persistence.error) {
      throw new Error(`[Curator Batch]: Estado da fila não persistido: ${persistence.error}`);
    }

    console.log('\n🏁 [Autonomous Curator]: Rodada em lote finalizada com sucesso.');
  }
}

// Registro de todos os plugins no Cordis
ctx.plugin(ingestorPlugin);
ctx.plugin(synthesizerPlugin);
ctx.plugin(academicValidatorPlugin);
ctx.plugin(publisherPlugin);
ctx.plugin(hermesNotifierPlugin);

ctx.plugin((ctx) => {
  const orchestrator = new GrimoarOrchestrator(ctx);
  console.log('⚡ [DeepSeek Harness / Cordis]: Orquestrador Design Grimoar 100% operacional.');

  const isBatchFlag = process.argv.includes('--batch') || process.env.CURATOR_BATCH === 'true';
  const target = process.argv[2];
  const isAudioFlag = process.argv.includes('--audio');
  const isQueueFlag = process.argv.includes('--queue');

  if (isBatchFlag) {
    orchestrator.runBatchCurator().catch((err) => {
      console.error('❌ Erro no curator batch:', err);
      process.exit(1);
    });
  } else if (target) {
    if (isQueueFlag || target.includes(',')) {
      const targets = target.split(',').map((s) => s.trim()).filter(Boolean);
      orchestrator
        .processQueue(targets)
        .then((results) => {
          const successes = results.filter((r) => r.success).length;
          console.log(`\n🏁 Fila finalizada: ${successes}/${results.length} verbetes processados com sucesso.`);
        })
        .catch((err) => {
          console.error('\n❌ Erro fatal na fila:', err);
          process.exit(1);
        });
    } else if (target.startsWith('http://') || target.startsWith('https://') || target === 'nngroup' || target === 'uxpodcast') {
      orchestrator
        .processContentToVerbete(target, isAudioFlag || target === 'uxpodcast')
        .then((res) => {
          if (res.success) {
            console.log(`\n🎉 Pipeline concluído com sucesso! Commit: ${res.commitHash} | Arquivo: ${res.verbetePath}`);
          } else {
            console.error(`\n❌ Falha no pipeline na etapa ${res.stage}:`, res.errors);
            process.exit(1);
          }
        })
        .catch((err) => {
          console.error('\n❌ Erro fatal no pipeline:', err);
          process.exit(1);
        });
    }
  } else if (process.env.NODE_ENV !== 'test') {
    // Inicialização da Varredura Autônoma em background quando executado sem alvos manuais
    orchestrator.startAutonomousScanner().catch((err) => {
      console.error('❌ Erro fatal no daemon autônomo:', err);
    });
  }
});
