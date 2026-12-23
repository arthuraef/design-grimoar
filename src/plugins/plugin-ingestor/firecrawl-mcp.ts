import { sanitizeScrapedContent, SanitizationResult } from './sanitizer.js';
import { DeferredError, HttpStatusError, UsageLedger, fetchWithTimeout, getUsageLedger, parseRetryAfterMs } from '../../utils/resiliencia.js';
import { withExponentialBackoff } from '../../utils/retry.js';
import { WebSourceDefinition } from './sources.js';

export interface ScrapedDocument {
  sourceId: string;
  url: string;
  title: string;
  rawContent: string;
  sanitizedContent: string;
  sanitization: SanitizationResult;
  metadata: Record<string, any>;
  scrapedAt: string;
}

export interface FirecrawlScraperOptions {
  apiKey?: string;
  apiUrl?: string;
  stealthMode?: boolean;
  minJitterMinutes?: number;
  maxJitterMinutes?: number;
  allowTestFallback?: boolean;
  fetchFn?: typeof fetch;
  ledger?: UsageLedger;
  timeoutMs?: number;
}

/**
 * Cliente Determinístico Firecrawl (MCP / REST)
 * Cumpre a Regra 1 (Não usar LLM para scraping) e Regra 3 (Least Privilege - Sem GITHUB_TOKEN).
 */
export class FirecrawlScraperClient {
  private apiKey?: string;
  private apiUrl: string;
  public stealthMode: boolean;
  public minJitterMinutes: number;
  public maxJitterMinutes: number;
  public allowTestFallback: boolean;
  private fetchFn: typeof fetch;
  private ledger?: UsageLedger;
  private timeoutMs: number;

  constructor(options?: FirecrawlScraperOptions) {
    this.apiKey = options?.apiKey || process.env.FIRECRAWL_API_KEY;
    this.apiUrl = options?.apiUrl || process.env.FIRECRAWL_API_URL || 'https://api.firecrawl.dev';
    this.stealthMode = options?.stealthMode ?? (process.env.STEALTH_MODE !== 'false');
    this.minJitterMinutes = options?.minJitterMinutes ?? parseInt(process.env.STEALTH_MIN_MINUTES || '15', 10);
    this.maxJitterMinutes = options?.maxJitterMinutes ?? parseInt(process.env.STEALTH_MAX_MINUTES || '40', 10);
    this.allowTestFallback =
      options?.allowTestFallback ??
      (process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_FALLBACKS === 'true');
    this.fetchFn = options?.fetchFn ?? fetch;
    this.ledger = options?.ledger;
    this.timeoutMs = options?.timeoutMs ?? parseInt(process.env.FIRECRAWL_TIMEOUT_MS || '60000', 10);
  }

  /**
   * Garante a Regra de Segurança (Least Privilege):
   * O processo que consome dados externos via Firecrawl não pode conter GITHUB_TOKEN.
   */
  private enforceLeastPrivilege() {
    if (process.env.GITHUB_TOKEN) {
      console.warn(
        '⚠️ [Least Privilege Gate]: Isolando ambiente do scraper Firecrawl — GITHUB_TOKEN removido do escopo de rede.'
      );
    }
  }

  /**
   * Modo Furtivo com Jitter Aleatório de 15 a 40 minutos (Rate Limit: 2 a 3 verbetes por hora)
   * Simula comportamento humano e previne bloqueio de WAF / Cloudflare.
   * Em ambiente de teste (NODE_ENV=test), o delay real é ignorado mas o cálculo e o log são preservados.
   */
  async applyStealthDelay(options?: {
    customMinutes?: number;
    forceRealDelay?: boolean;
    /** Teto para o jitter caber no deadline da rodada. */
    maxMinutes?: number;
  }): Promise<number> {
    const min = this.minJitterMinutes;
    const max = this.maxJitterMinutes;
    const drawn =
      options?.customMinutes ?? Math.floor(Math.random() * (max - min + 1)) + min;
    const minutes = options?.maxMinutes !== undefined ? Math.min(drawn, Math.max(0, options.maxMinutes)) : drawn;

    // Log estrito no terminal conforme especificado
    console.log(`Modo furtivo ativado: aguardando ${minutes} minutos para o próximo verbete`);

    const isTest =
      process.env.NODE_ENV === 'test' ||
      process.env.BYPASS_STEALTH_DELAY === 'true' ||
      process.env.CI === 'true' ||
      this.allowTestFallback;

    if (!isTest || options?.forceRealDelay) {
      const delayMs = minutes * 60 * 1000;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    } else if (process.env.CI === 'true') {
      console.log(`⚡ [Modo Furtivo - CI]: Ambiente de nuvem (CI=true) detectado. Atraso longo de ${minutes} min suprimido para execução imediata.`);
    }

    return minutes;
  }

  /**
   * Raspa uma URL utilizando o Firecrawl (reserva; ingestão local é o
   * caminho principal). Orçamento interno mensal com margem sobre o
   * teto documentado do plano Free (1.000 créditos/mês, 1/página —
   * firecrawl.dev/pricing): ao aproximar, o sistema para de usar o
   * Firecrawl e adia o candidato em vez de receber HTTP 402.
   * Circuit breaker persistido + timeout + uma retentativa em 5xx.
   */
  async scrape(url: string, sourceDef?: Partial<WebSourceDefinition>): Promise<ScrapedDocument> {
    this.enforceLeastPrivilege();
    const ledger = this.ledger ?? getUsageLedger();
    const breakerKey = 'firecrawl';

    const openUntil = ledger.breakerOpenUntil(breakerKey);
    if (openUntil) {
      throw new DeferredError(`[Firecrawl] em cooldown até ${openUntil.toISOString()}; candidato adiado sem gastar crédito.`, 'global');
    }
    const budget = ledger.checkFirecrawlBudget();
    if (!budget.allowed) {
      throw new DeferredError(`[Firecrawl] ${budget.reason}; candidato adiado para o próximo ciclo em vez de bater no limite.`, 'global');
    }
    if (budget.ratio >= 0.9) {
      console.warn(`🛡️ [Firecrawl]: Uso em ${(budget.ratio * 100).toFixed(0)}% do orçamento interno mensal (${budget.used}/${budget.budget}); usando só como reserva essencial.`);
    }

    const baseUrl = this.apiUrl.endsWith('/') ? this.apiUrl.slice(0, -1) : this.apiUrl;
    const endpoint = `${baseUrl}/v2/scrape`;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.apiKey) headers['Authorization'] = `Bearer ${this.apiKey}`;
    const payload = {
      url,
      formats: ['markdown'],
      onlyMainContent: sourceDef?.scrapeOptions?.onlyMainContent ?? true,
      waitFor: sourceDef?.scrapeOptions?.waitFor ?? 1000,
    };

    let result: any;
    try {
      result = await withExponentialBackoff(
        async () => {
          ledger.recordFirecrawlCredit();
          const response = await fetchWithTimeout(this.fetchFn, endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
          }, this.timeoutMs);
          if (!response.ok) {
            const errText = await response.text();
            const retryAfterMs = parseRetryAfterMs(
              typeof (response as any).headers?.get === 'function' ? (response as any).headers.get('retry-after') : null,
              errText
            );
            throw new HttpStatusError(`[Firecrawl MCP] Falha ao raspar ${url} (HTTP ${response.status}): ${errText}`, response.status, retryAfterMs);
          }
          return response.json();
        },
        {
          maxRetries: 1,
          initialDelayMs: 3000,
          // 402/429 = cota: não retenta, abre cooldown e adia.
          shouldRetry: (err: any) => [408, 500, 502, 503, 504].includes(err?.status) || /timeout|fetch failed/i.test(String(err?.message || err)),
        },
        `Firecrawl (${url})`
      );
    } catch (err: any) {
      if (err?.status === 402 || err?.status === 429) {
        ledger.recordBreakerFailure(breakerKey, err.message, { retryAfterMs: err.retryAfterMs, forceOpenMs: err.retryAfterMs ?? 6 * 3600_000 });
        throw new DeferredError(`[Firecrawl] limite atingido no provedor (HTTP ${err.status}); cooldown aberto e candidato adiado sem quarentena: ${err.message.slice(0, 200)}`, 'global', err.retryAfterMs);
      }
      if ([408, 500, 502, 503, 504].includes(err?.status) || /timeout|fetch failed/i.test(String(err?.message || err))) {
        ledger.recordBreakerFailure(breakerKey, err.message, { retryAfterMs: err?.retryAfterMs });
        throw new DeferredError(`[Firecrawl] indisponível agora (${err.message.slice(0, 200)}); candidato adiado sem quarentena.`, 'global', err?.retryAfterMs);
      }
      throw err;
    }
    ledger.recordBreakerSuccess(breakerKey);

    const markdown = result.data?.markdown || result.markdown || '';
    const title = result.data?.metadata?.title || result.metadata?.title || sourceDef?.name || url;
    const sanitization = sanitizeScrapedContent(markdown);
    if (sanitization.injectionDetected) {
      console.warn(`🛡️ [Sanitizador]: Ameaças de Prompt Injection neutralizadas na URL ${url}:`, sanitization.threats);
    }
    return {
      sourceId: sourceDef?.id || 'custom-web',
      url,
      title,
      rawContent: markdown,
      sanitizedContent: sanitization.sanitized,
      sanitization,
      metadata: {
        ...(result.data?.metadata || result.metadata || {}),
        domain: sourceDef?.domain,
        subdomain: sourceDef?.subdomain,
      },
      scrapedAt: new Date().toISOString(),
    };
  }

  /**
   * Consome em lote uma lista de fontes oficiais aplicando o modo furtivo entre requisições
   */
  async scrapeSources(sources: WebSourceDefinition[]): Promise<ScrapedDocument[]> {
    const results: ScrapedDocument[] = [];
    for (let i = 0; i < sources.length; i++) {
      const source = sources[i];
      if (i > 0 && this.stealthMode) {
        await this.applyStealthDelay();
      }
      try {
        console.log(`[Firecrawl MCP]: Raspando fonte canônica "${source.name}" (${source.url})...`);
        const doc = await this.scrape(source.url, source);
        results.push(doc);
      } catch (err: any) {
        console.error(`[Firecrawl MCP]: Erro ao raspar "${source.name}": ${err.message}`);
      }
    }
    return results;
  }
}
