import { Context } from '@deepseek-ai/cordis';
import { FirecrawlScraperClient, ScrapedDocument } from './firecrawl-mcp.js';
import { LocalScraperClient } from './local-scraper.js';
import { OFFICIAL_WEB_SOURCES } from './sources.js';
import { isDeferredError, isRobotsDisallowed } from '../../utils/resiliencia.js';

export interface IngestorConfig {
  firecrawlApiKey?: string;
  firecrawlApiUrl?: string;
  allowTestFallback?: boolean;
}

/**
 * Plugin Ingestor (redação com editor): lê as URLs da pauta de Arthur
 * (local primeiro, Firecrawl como reserva), sanitiza contra prompt
 * injection e devolve o texto. Sem ASR/podcast, sem stealth/jitter
 * (cadência diária com PR não tem ritmo para disfarçar) e sem ler
 * credencial de escrita — no workflow, este job é somente-leitura.
 * Embeddings/roteador semântico viraram ferramenta opcional fora do
 * pipeline (duplicata = trava por conceito + revisão no PR).
 */
export class IngestorPlugin {
  public firecrawl: FirecrawlScraperClient;
  public localScraper: LocalScraperClient;

  constructor(public ctx: Context, public config: IngestorConfig = {}) {
    this.firecrawl = new FirecrawlScraperClient({
      apiKey: config.firecrawlApiKey,
      apiUrl: config.firecrawlApiUrl,
      allowTestFallback: config.allowTestFallback,
    });
    this.localScraper = new LocalScraperClient();
    console.log('🔌 [Plugin Ingestor]: Inicializado (fontes da pauta, somente leitura).');
    console.log(`   - Fontes web conhecidas: ${OFFICIAL_WEB_SOURCES.map((s) => s.id).join(', ')}`);
  }

  /** Lê uma URL da pauta: local primeiro, Firecrawl só como reserva. */
  async ingestWeb(url: string): Promise<{ document: ScrapedDocument }> {
    console.log(`\n📥 [Plugin Ingestor]: Ingestão de: ${url}`);
    let document: ScrapedDocument;
    if (process.env.INGESTION_MODE === 'firecrawl-first') {
      try {
        document = await this.firecrawl.scrape(url);
      } catch (firecrawlErr: any) {
        if (!isDeferredError(firecrawlErr)) throw firecrawlErr;
        console.warn(`⚠️ [Plugin Ingestor]: Firecrawl indisponível sem bater em limite (${firecrawlErr.message}). Usando ingestão local...`);
        document = await this.localScraper.scrape(url);
      }
    } else {
      try {
        document = await this.localScraper.scrape(url);
        console.log(`✅ [Plugin Ingestor]: Ingestão local concluída (${document.sanitizedContent.length} caracteres).`);
      } catch (localErr: any) {
        // Robots proibiu ou host pediu pausa (429/503/crawl-delay):
        // cair para o Firecrawl contornaria a proibição/pausa.
        if (isRobotsDisallowed(localErr) || isDeferredError(localErr)) throw localErr;
        console.warn(`⚠️ [Plugin Ingestor]: Ingestão local insuficiente (${localErr.message}). Tentando reserva Firecrawl...`);
        document = await this.firecrawl.scrape(url);
        document.metadata = { ...document.metadata, ingestion: 'firecrawl-fallback', localError: localErr.message };
      }
    }
    return { document };
  }
}

export default function apply(ctx: Context, config: IngestorConfig = {}) {
  const plugin = new IngestorPlugin(ctx, config);
  try {
    ctx.reflect.provide('ingestor', plugin);
  } catch {
    // Ignora se já estiver provido
  }
  Object.defineProperty(ctx.root, 'ingestor', {
    value: plugin,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(ctx, 'ingestor', {
    value: plugin,
    writable: true,
    configurable: true,
  });
  return plugin;
}

export * from './sanitizer.js';
export * from './sources.js';
export * from './firecrawl-mcp.js';
export * from './local-scraper.js';
