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
  allowTestFallback?: boolean;
  fetchFn?: typeof fetch;
  ledger?: UsageLedger;
  timeoutMs?: number;
}

/**
 * Cliente Determinístico Firecrawl (MCP / REST)
 * Sem LLM para scraping e sem ler credencial de escrita: quem lê a
 * web não tem GITHUB_TOKEN (job de ingestão somente-leitura).
 */
export class FirecrawlScraperClient {
  private apiKey?: string;
  private apiUrl: string;
  public allowTestFallback: boolean;
  private fetchFn: typeof fetch;
  private ledger?: UsageLedger;
  private timeoutMs: number;

  constructor(options?: FirecrawlScraperOptions) {
    this.apiKey = options?.apiKey || process.env.FIRECRAWL_API_KEY;
    this.apiUrl = options?.apiUrl || process.env.FIRECRAWL_API_URL || 'https://api.firecrawl.dev';
    this.allowTestFallback =
      options?.allowTestFallback ??
      (process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_FALLBACKS === 'true');
    this.fetchFn = options?.fetchFn ?? fetch;
    this.ledger = options?.ledger;
    this.timeoutMs = options?.timeoutMs ?? parseInt(process.env.FIRECRAWL_TIMEOUT_MS || '60000', 10);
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

  /** Consome em lote uma lista de fontes (ferramenta manual; o pipeline lê a pauta). */
  async scrapeSources(sources: WebSourceDefinition[]): Promise<ScrapedDocument[]> {
    const results: ScrapedDocument[] = [];
    for (let i = 0; i < sources.length; i++) {
      const source = sources[i];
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
