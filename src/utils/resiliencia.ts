import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Resiliência sistêmica do curador (ordem de Arthur, 21/12/2026):
 * o sistema é feito para o erro NÃO ocorrer. Se uma ferramenta tem
 * limite, o sistema se adapta para nunca bater no limite — usa menos
 * (orçamento com margem, ritmo reduzido, lote menor) ou troca de
 * ferramenta (cadeia de reservas). Alerta só quando a adaptação esgota.
 *
 * Limites documentados reais (ver RESILIENCIA.md na raiz):
 * - Gemini API: o Google NÃO publica RPM/RPD por modelo; os limites são
 *   por projeto (não por chave), aparecem no AI Studio, o RPD reseta à
 *   meia-noite do Pacífico e "não são garantidos"
 *   (https://ai.google.dev/gemini-api/docs/rate-limits). Por isso os
 *   orçamentos abaixo são tetos INTERNOS conservadores e configuráveis,
 *   não números do Google: o sistema se freia bem antes de qualquer
 *   teto plausível e, se mesmo assim receber 429, abre o circuit
 *   breaker e troca de modelo/provedor em vez de insistir.
 * - Firecrawl Free: 1.000 créditos/mês, 1 crédito por página raspada,
 *   10 req/min em /scrape, 2 concorrentes; sem créditos, HTTP 402
 *   (https://www.firecrawl.dev/pricing). Orçamento interno padrão:
 *   700 créditos/mês (70% do teto documentado).
 * - GitHub REST com GITHUB_TOKEN: 1.000 req/hora por repositório
 *   (https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api).
 *   O curador usa no máximo 1 chamada de issue por rodada, com
 *   cooldown persistido — ordens de magnitude abaixo do teto.
 *
 * Estado persistido a cada passo em taxonomia/.uso-externo.json
 * (commitado pelo persistQueueState junto com tracker/DLQ), com
 * escrita atômica (tmp + rename): matar o processo no meio de uma
 * chamada nunca corrompe o contador nem perde o cooldown.
 */

export type DeferredScope = 'global' | 'candidato';

/**
 * Adiamento adaptativo: não é falha do candidato nem da rodada.
 * O sistema detectou que insistir agora bateria num limite (orçamento,
 * circuit breaker, Retry-After do host) e adia para a próxima janela.
 * Nunca conta para quarentena (DLQ) e nunca gera alerta sozinho.
 * scope 'global' = infraestrutura compartilhada (LLM/Firecrawl):
 * tentar outro candidato agora gastaria o mesmo recurso — para a rodada.
 * scope 'candidato' = host/fonte específica: pula para o próximo candidato.
 */
export class DeferredError extends Error {
  readonly deferred = true;
  constructor(
    message: string,
    readonly scope: DeferredScope = 'global',
    readonly retryAfterMs?: number
  ) {
    super(message);
    this.name = 'DeferredError';
  }
}

export function isDeferredError(err: unknown): err is DeferredError {
  return Boolean(err && typeof err === 'object' && (err as any).deferred === true);
}

/** robots.txt proibiu: não é transitório e NUNCA deve cair para outra
 *  ferramenta de raspagem (isso contornaria a proibição do site). */
export class RobotsDisallowedError extends Error {
  readonly robotsDisallowed = true;
  constructor(message: string) {
    super(message);
    this.name = 'RobotsDisallowedError';
  }
}

export function isRobotsDisallowed(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as any).robotsDisallowed === true);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Escrita atômica: tmp no mesmo diretório + rename. */
export function atomicWriteFileSync(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, `.tmp-${process.pid}-${Math.random().toString(36).slice(2)}`);
  fs.writeFileSync(tmp, content, 'utf-8');
  fs.renameSync(tmp, filePath);
}

export function atomicWriteJsonSync(filePath: string, data: unknown): void {
  atomicWriteFileSync(filePath, JSON.stringify(data, null, 2) + '\n');
}

/**
 * Retry-After (segundos ou data HTTP) e o "Please retry in 1h28m19s"
 * que o Gemini devolve no corpo do 429.
 */
export function parseRetryAfterMs(headerValue: string | null | undefined, body?: string, now = Date.now()): number | undefined {
  if (headerValue) {
    const secs = Number(headerValue);
    if (Number.isFinite(secs) && secs >= 0) return secs * 1000;
    const when = Date.parse(headerValue);
    if (Number.isFinite(when)) return Math.max(0, when - now);
  }
  if (body) {
    const m = body.match(/retry in\s+(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:([\d.]+)s)?/i);
    if (m && (m[1] || m[2] || m[3])) {
      return ((Number(m[1] || 0) * 3600) + (Number(m[2] || 0) * 60) + Number(m[3] || 0)) * 1000;
    }
  }
  return undefined;
}

export class HttpStatusError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterMs?: number
  ) {
    super(message);
    this.name = 'HttpStatusError';
  }
}

/** fetch com timeout duro: nenhuma chamada externa pode pendurar a
 *  rodada até o timeout do job (30 min no workflow). */
export async function fetchWithTimeout(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, { ...init, signal: controller.signal });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error(`timeout de ${timeoutMs}ms ao chamar ${new URL(url).host} (fetch abortado)`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function envInt(name: string, fallback: number, env: NodeJS.ProcessEnv = process.env): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/** Dia no fuso do Pacífico (reset do RPD do Gemini documentado pelo Google). */
export function pacificDayKey(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function monthKey(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

/**
 * Orçamento interno diário de chamadas LLM por modelo (teto nosso,
 * não do provedor). Conservador de propósito: leituras públicas de
 * projetos free (set/out 2026) relatam RPD muito menor para modelos
 * "flash" do que para "flash-lite"; como o Google não garante número
 * nenhum, o padrão fica bem abaixo do relatado e é ajustável por
 * GRIMOAR_LLM_DAILY_BUDGET (global) sem tocar em código.
 */
export function llmDailyBudgetForModel(model: string, env: NodeJS.ProcessEnv = process.env, baseUrl = ''): number {
  const global = envInt('GRIMOAR_LLM_DAILY_BUDGET', -1, env);
  if (global >= 0) return global;
  let host = '';
  try { host = new URL(baseUrl).host; } catch { /* sem host: regra por modelo */ }
  // Reserva externa free (21/12/2026): orçamento interno com margem
  // abaixo do teto real, compartilhado entre lexicógrafo e auditor
  // (mesma chave host/modelo no ledger).
  // OpenRouter free: 50 req/dia sem compra ⇒ usamos no máximo 35 (70%).
  if (host.includes('openrouter.ai')) return envInt('OPENROUTER_DAILY_BUDGET', 35, env);
  // Groq free: 1.000 req/dia mas 200.000 tokens/dia; verbete longo
  // consome milhares de tokens/chamada ⇒ teto interno baixo e seguro.
  if (host.includes('groq.com')) return envInt('GROQ_DAILY_BUDGET', 24, env);
  const m = model.toLowerCase();
  if (m.includes('flash-lite')) return 300;
  if (m.includes('flash')) return 12;
  return 240;
}

/** Intervalo mínimo entre chamadas ao mesmo modelo (ritmo, não rajada).
 *  5s ⇒ no máximo 12 chamadas/min ao mesmo modelo, abaixo de qualquer
 *  RPM free relatado; configurável por GRIMOAR_LLM_MIN_INTERVAL_MS. */
export function llmMinIntervalMs(env: NodeJS.ProcessEnv = process.env): number {
  return envInt('GRIMOAR_LLM_MIN_INTERVAL_MS', 5000, env);
}

export interface BreakerState {
  consecutiveFailures: number;
  openUntil?: string;
  lastError?: string;
  updatedAt: string;
}

export interface UsageState {
  version: number;
  /** chamadas LLM tentadas por dia (Pacífico) e chave host/modelo */
  llmCallsByDay: Record<string, Record<string, number>>;
  /** créditos Firecrawl tentados por mês */
  firecrawlCreditsByMonth: Record<string, number>;
  /** chamadas à API de embeddings por mês (só se configurada) */
  embeddingApiCallsByMonth: Record<string, number>;
  breakers: Record<string, BreakerState>;
  lastCallAt: Record<string, string>;
  hostLastFetchAt: Record<string, string>;
  alertCooldowns: Record<string, string>;
}

const EMPTY_STATE = (): UsageState => ({
  version: 1,
  llmCallsByDay: {},
  firecrawlCreditsByMonth: {},
  embeddingApiCallsByMonth: {},
  breakers: {},
  lastCallAt: {},
  hostLastFetchAt: {},
  alertCooldowns: {},
});

export function defaultUsageStatePath(env: NodeJS.ProcessEnv = process.env): string {
  if (env.GRIMOAR_USAGE_STATE_PATH) return path.resolve(env.GRIMOAR_USAGE_STATE_PATH);
  // Testes nunca sujam o estado versionado do repo.
  if (env.NODE_ENV === 'test') {
    return path.join(os.tmpdir(), `grimoar-uso-externo-test-${process.pid}.json`);
  }
  return path.resolve('taxonomia/.uso-externo.json');
}

export interface BudgetCheck {
  allowed: boolean;
  used: number;
  budget: number;
  ratio: number;
  reason?: string;
}

export class UsageLedger {
  readonly filePath: string;
  private state: UsageState;
  private readonly env: NodeJS.ProcessEnv;

  constructor(filePath: string = defaultUsageStatePath(), env: NodeJS.ProcessEnv = process.env) {
    this.filePath = filePath;
    this.env = env;
    this.state = this.load();
  }

  private load(): UsageState {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'));
        return { ...EMPTY_STATE(), ...parsed };
      }
    } catch (err: any) {
      console.warn(`[Resiliência]: Estado de uso ilegível (${err.message}); reinicializando contadores.`);
    }
    return EMPTY_STATE();
  }

  /** Persiste a cada passo (atômico). Falha de escrita não derruba a rodada. */
  save(): void {
    try {
      this.prune();
      atomicWriteJsonSync(this.filePath, this.state);
    } catch (err: any) {
      console.warn(`[Resiliência]: Não foi possível persistir ${this.filePath}: ${err.message}`);
    }
  }

  private prune(): void {
    // Mantém só os últimos 7 dias / 3 meses: arquivo de estado não cresce sem fim.
    const days = Object.keys(this.state.llmCallsByDay).sort();
    for (const d of days.slice(0, Math.max(0, days.length - 7))) delete this.state.llmCallsByDay[d];
    for (const rec of [this.state.firecrawlCreditsByMonth, this.state.embeddingApiCallsByMonth]) {
      const months = Object.keys(rec).sort();
      for (const m of months.slice(0, Math.max(0, months.length - 3))) delete rec[m];
    }
  }

  snapshot(): UsageState {
    return JSON.parse(JSON.stringify(this.state));
  }

  // ---------- LLM ----------

  llmKey(baseUrl: string, model: string): string {
    let host = baseUrl;
    try { host = new URL(baseUrl).host; } catch { /* mantém cru */ }
    return `${host}/${model}`;
  }

  llmUsageToday(baseUrl: string, model: string, now = new Date()): number {
    return this.state.llmCallsByDay[pacificDayKey(now)]?.[this.llmKey(baseUrl, model)] ?? 0;
  }

  checkLlmBudget(baseUrl: string, model: string, now = new Date()): BudgetCheck {
    const budget = llmDailyBudgetForModel(model, this.env, baseUrl);
    const used = this.llmUsageToday(baseUrl, model, now);
    const ratio = budget > 0 ? used / budget : 1;
    return {
      allowed: used < budget,
      used,
      budget,
      ratio,
      reason: used < budget ? undefined : `orçamento interno diário de ${model} atingido (${used}/${budget} chamadas hoje)`,
    };
  }

  /** Conta a tentativa ANTES da chamada e persiste: tentativa também
   *  consome cota do provedor, e processo morto no meio não zera o dia. */
  recordLlmCall(baseUrl: string, model: string, now = new Date()): number {
    const day = pacificDayKey(now);
    const key = this.llmKey(baseUrl, model);
    this.state.llmCallsByDay[day] = this.state.llmCallsByDay[day] ?? {};
    this.state.llmCallsByDay[day][key] = (this.state.llmCallsByDay[day][key] ?? 0) + 1;
    this.state.lastCallAt[`llm:${key}`] = now.toISOString();
    this.save();
    return this.state.llmCallsByDay[day][key];
  }

  /** Espera de ritmo até poder chamar de novo o mesmo modelo (ms). */
  llmPacingWaitMs(baseUrl: string, model: string, now = new Date()): number {
    const last = this.state.lastCallAt[`llm:${this.llmKey(baseUrl, model)}`];
    if (!last) return 0;
    const elapsed = now.getTime() - Date.parse(last);
    return Math.max(0, llmMinIntervalMs(this.env) - elapsed);
  }

  /**
   * Razão efetiva considerando as cadeias de reserva por papel: para
   * cada papel vale o modelo MENOS usado da cadeia (a chamada cai para
   * ele quando o principal esgota o orçamento — ex.: lexicógrafo em
   * gemini-3.5-flash com teto 12/dia não adia a rodada se o flash-lite
   * da cadeia está livre); entre papéis vale o pior.
   */
  llmChainRatio(chains: Array<Array<{ baseUrl: string; model: string }>>, now = new Date()): number {
    const perRole = chains.filter((c) => c.length).map((chain) =>
      Math.min(...chain.map((m) => this.checkLlmBudget(m.baseUrl, m.model, now).ratio))
    );
    return perRole.length ? Math.max(...perRole) : 0;
  }

  /** Maior razão de uso entre os modelos configurados (para adaptar o lote). */
  llmWorstRatio(models: Array<{ baseUrl: string; model: string }>, now = new Date()): number {
    if (!models.length) return 0;
    return Math.max(...models.map((m) => this.checkLlmBudget(m.baseUrl, m.model, now).ratio));
  }

  // ---------- Firecrawl / embeddings API ----------

  firecrawlMonthlyBudget(): number {
    // 700 = 70% dos 1.000 créditos/mês do plano Free documentado.
    return envInt('FIRECRAWL_MONTHLY_CREDIT_BUDGET', 700, this.env);
  }

  checkFirecrawlBudget(now = new Date()): BudgetCheck {
    const budget = this.firecrawlMonthlyBudget();
    const used = this.state.firecrawlCreditsByMonth[monthKey(now)] ?? 0;
    return {
      allowed: used < budget,
      used,
      budget,
      ratio: budget > 0 ? used / budget : 1,
      reason: used < budget ? undefined : `orçamento interno mensal do Firecrawl atingido (${used}/${budget} créditos)`,
    };
  }

  recordFirecrawlCredit(now = new Date()): number {
    const month = monthKey(now);
    this.state.firecrawlCreditsByMonth[month] = (this.state.firecrawlCreditsByMonth[month] ?? 0) + 1;
    this.state.lastCallAt['firecrawl'] = now.toISOString();
    this.save();
    return this.state.firecrawlCreditsByMonth[month];
  }

  checkEmbeddingApiBudget(now = new Date()): BudgetCheck {
    const budget = envInt('EMBEDDING_API_MONTHLY_BUDGET', 200, this.env);
    const used = this.state.embeddingApiCallsByMonth[monthKey(now)] ?? 0;
    return {
      allowed: used < budget,
      used,
      budget,
      ratio: budget > 0 ? used / budget : 1,
      reason: used < budget ? undefined : `orçamento interno mensal da API de embeddings atingido (${used}/${budget})`,
    };
  }

  recordEmbeddingApiCall(now = new Date()): void {
    const month = monthKey(now);
    this.state.embeddingApiCallsByMonth[month] = (this.state.embeddingApiCallsByMonth[month] ?? 0) + 1;
    this.save();
  }

  // ---------- Circuit breaker persistido ----------

  breakerOpenUntil(key: string, now = new Date()): Date | null {
    const b = this.state.breakers[key];
    if (!b?.openUntil) return null;
    const until = new Date(b.openUntil);
    return until.getTime() > now.getTime() ? until : null;
  }

  isBreakerOpen(key: string, now = new Date()): boolean {
    return this.breakerOpenUntil(key, now) !== null;
  }

  /**
   * Registra falha transitória. Abre o breaker após 3 falhas seguidas
   * (ou imediatamente se o provedor pediu uma espera longa via
   * Retry-After), com cooldown exponencial 30min → 1h → 2h … teto 6h.
   * Persistido: a próxima rodada (20 min depois) já nasce sabendo que
   * aquele provedor está fora e vai direto para a reserva.
   */
  recordBreakerFailure(key: string, error: string, opts: { retryAfterMs?: number; forceOpenMs?: number; now?: Date } = {}): BreakerState {
    const now = opts.now ?? new Date();
    const prev = this.state.breakers[key];
    const failures = (prev?.consecutiveFailures ?? 0) + 1;
    const threshold = envInt('GRIMOAR_BREAKER_THRESHOLD', 3, this.env);
    let openUntil: string | undefined = prev?.openUntil;
    const askedWait = opts.retryAfterMs ?? 0;
    if (opts.forceOpenMs || askedWait >= 60_000 || failures >= threshold) {
      const exponential = Math.min(30 * 60_000 * Math.pow(2, Math.max(0, failures - threshold)), 6 * 3600_000);
      const cooldown = Math.max(opts.forceOpenMs ?? 0, askedWait, failures >= threshold ? exponential : 0);
      openUntil = new Date(now.getTime() + cooldown).toISOString();
      console.warn(`🔌 [Circuit Breaker]: ${key} aberto até ${openUntil} (${failures} falha(s) seguida(s)): ${error.slice(0, 160)}`);
    }
    const next: BreakerState = { consecutiveFailures: failures, openUntil, lastError: error.slice(0, 300), updatedAt: now.toISOString() };
    this.state.breakers[key] = next;
    this.save();
    return next;
  }

  recordBreakerSuccess(key: string, now = new Date()): void {
    if (!this.state.breakers[key]) return;
    this.state.breakers[key] = { consecutiveFailures: 0, updatedAt: now.toISOString() };
    this.save();
  }

  // ---------- Ritmo por host (ingestão local) ----------

  hostWaitMs(host: string, minIntervalMs: number, now = new Date()): number {
    const last = this.state.hostLastFetchAt[host];
    if (!last || minIntervalMs <= 0) return 0;
    return Math.max(0, minIntervalMs - (now.getTime() - Date.parse(last)));
  }

  recordHostFetch(host: string, now = new Date()): void {
    this.state.hostLastFetchAt[host] = now.toISOString();
    this.save();
  }

  // ---------- Cooldown de alertas ----------

  /** True se já alertamos esta mesma assinatura dentro da janela. */
  alertInCooldown(fingerprint: string, cooldownMs: number, now = new Date()): boolean {
    const last = this.state.alertCooldowns[fingerprint];
    return Boolean(last && now.getTime() - Date.parse(last) < cooldownMs);
  }

  recordAlert(fingerprint: string, now = new Date()): void {
    this.state.alertCooldowns[fingerprint] = now.toISOString();
    this.save();
  }
}

let sharedLedger: UsageLedger | null = null;
/** Ledger compartilhado do processo (um arquivo, um contador). */
export function getUsageLedger(): UsageLedger {
  if (!sharedLedger) sharedLedger = new UsageLedger();
  return sharedLedger;
}

/**
 * Adaptação do lote conforme a razão de uso do orçamento LLM:
 * quanto mais perto do teto interno, menos tentativas de verificação
 * (cada tentativa = 2 chamadas) e menor o lote — o sistema desacelera
 * sozinho em vez de bater no limite do provedor.
 */
export function adaptBatchPlan(input: {
  requestedBatch: number;
  requestedMaxAttempts: number;
  worstLlmRatio: number;
}): { batchSize: number; maxAttempts: number; deferred: boolean; notes: string[] } {
  const notes: string[] = [];
  let batchSize = Math.max(1, input.requestedBatch);
  let maxAttempts = Math.max(1, input.requestedMaxAttempts);
  if (input.worstLlmRatio >= 1) {
    return { batchSize: 0, maxAttempts, deferred: true, notes: ['orçamento interno de LLM do dia esgotado: rodada adiada para a próxima janela'] };
  }
  if (input.worstLlmRatio >= 0.9) {
    maxAttempts = 1;
    batchSize = 1;
    notes.push(`uso de LLM em ${(input.worstLlmRatio * 100).toFixed(0)}% do orçamento interno: lote=1, tentativas de verificação=1`);
  } else if (input.worstLlmRatio >= 0.7) {
    maxAttempts = Math.min(maxAttempts, 2);
    notes.push(`uso de LLM em ${(input.worstLlmRatio * 100).toFixed(0)}% do orçamento interno: tentativas de verificação reduzidas para ${maxAttempts}`);
  }
  return { batchSize, maxAttempts, deferred: false, notes };
}
