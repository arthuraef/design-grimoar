import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import TurndownService from 'turndown';
import { sanitizeScrapedContent } from './sanitizer.js';
import type { ScrapedDocument } from './firecrawl-mcp.js';
import type { WebSourceDefinition } from './sources.js';

/**
 * Ingestão local (Fase 1 da reestruturação): fetch + Readability + Turndown.
 * Caminho principal sem serviço externo, sem chave e sem cota.
 * O Firecrawl v2 vira apenas reserva quando o conteúdo local é insuficiente.
 * Determinístico (Regra 1) e sem GITHUB_TOKEN no escopo de rede (Regra 3).
 */

export const LOCAL_SCRAPER_USER_AGENT =
  'DesignGrimoarCurator/2.0 (+https://github.com/arthuraef/design-grimoar; curadoria educacional, 2-3 requisicoes/hora)';

export interface LocalScraperOptions {
  timeoutMs?: number;
  maxBytes?: number;
  minContentChars?: number;
  respectRobots?: boolean;
  fetchFn?: typeof fetch;
}

export interface ExtractedArticle {
  title: string;
  markdown: string;
  textLength: number;
}

const DEFAULT_MIN_CHARS = 600;

/** Extrai artigo de um HTML já baixado (testável offline com fixtures). */
export function extractArticleFromHtml(html: string, url: string): ExtractedArticle {
  const { document } = parseHTML(html);
  // linkedom não resolve URLs relativas sozinho; Readability usa documentURI/baseURI
  try {
    Object.defineProperty(document, 'baseURI', { value: url, configurable: true });
  } catch { /* segue sem baseURI */ }

  const reader = new Readability(document as any, { charThreshold: 200 });
  const article = reader.parse();

  const turndown = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });
  let markdown = '';
  let title = '';
  if (article?.content) {
    markdown = turndown.turndown(article.content).trim();
    title = (article.title || '').trim();
  }
  if (!title) {
    title = (document.querySelector('title')?.textContent || '').trim();
  }
  // Fallback: corpo inteiro sem navegação óbvia, se o Readability desistir
  if (markdown.length < 200) {
    const bodyHtml = document.body?.innerHTML || '';
    if (bodyHtml) {
      const fallback = turndown.turndown(bodyHtml).trim();
      if (fallback.length > markdown.length) markdown = fallback;
    }
  }
  return { title, markdown, textLength: markdown.replace(/\s+/g, ' ').length };
}

/** Critério de qualidade: curto demais ou com cara de navegação/rodapé → reserva. */
export function assessContentQuality(markdown: string, minChars: number = DEFAULT_MIN_CHARS): { ok: boolean; reason: string } {
  const text = markdown.replace(/\s+/g, ' ').trim();
  if (text.length < minChars) {
    return { ok: false, reason: `conteúdo curto demais (${text.length} < ${minChars} caracteres)` };
  }
  const lines = markdown.split('\n').map((l) => l.trim()).filter(Boolean);
  const linkLines = lines.filter((l) => /^\[.*\]\(.*\)$/.test(l) || (l.match(/\]\(/g) || []).length >= 3).length;
  if (lines.length > 10 && linkLines / lines.length > 0.6) {
    return { ok: false, reason: 'conteúdo com cara de navegação/índice (maioria das linhas são links)' };
  }
  const navWords = (text.match(/\b(menu|sign in|log in|subscribe|cookie|privacy policy|terms of service)\b/gi) || []).length;
  if (navWords > 12 && text.length < 3000) {
    return { ok: false, reason: 'conteúdo dominado por navegação/rodapé' };
  }
  return { ok: true, reason: 'ok' };
}

/** Parser mínimo de robots.txt (grupos User-agent: * e o nosso agente). */
export function isPathAllowedByRobots(robotsTxt: string, pathname: string, agent = 'designgrimoarcurator'): boolean {
  const groups: Array<{ agents: string[]; disallow: string[]; allow: string[] }> = [];
  let current: { agents: string[]; disallow: string[]; allow: string[] } | null = null;
  for (const rawLine of robotsTxt.split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (field === 'user-agent') {
      if (!current || current.disallow.length || current.allow.length) {
        current = { agents: [], disallow: [], allow: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
    } else if (current && field === 'disallow' && value) {
      current.disallow.push(value);
    } else if (current && field === 'allow' && value) {
      current.allow.push(value);
    }
  }
  const applicable = groups.filter(
    (g) => g.agents.includes('*') || g.agents.some((a) => agent.includes(a) || a.includes(agent))
  );
  // Regra mais específica (prefixo mais longo) vence; Allow vence empate.
  let best: { len: number; allowed: boolean } | null = null;
  for (const g of applicable) {
    for (const p of g.disallow) {
      if (pathname.startsWith(p) && (!best || p.length > best.len)) best = { len: p.length, allowed: false };
    }
    for (const p of g.allow) {
      if (pathname.startsWith(p) && (!best || p.length >= best.len)) best = { len: p.length, allowed: true };
    }
  }
  return best ? best.allowed : true;
}

export class LocalScraperClient {
  private timeoutMs: number;
  private maxBytes: number;
  private minContentChars: number;
  private respectRobots: boolean;
  private fetchFn: typeof fetch;

  constructor(options: LocalScraperOptions = {}) {
    this.timeoutMs = options.timeoutMs ?? parseInt(process.env.LOCAL_SCRAPE_TIMEOUT_MS || '20000', 10);
    this.maxBytes = options.maxBytes ?? parseInt(process.env.LOCAL_SCRAPE_MAX_BYTES || String(3 * 1024 * 1024), 10);
    this.minContentChars = options.minContentChars ?? parseInt(process.env.LOCAL_SCRAPE_MIN_CHARS || String(DEFAULT_MIN_CHARS), 10);
    this.respectRobots = options.respectRobots ?? process.env.RESPECT_ROBOTS_TXT !== 'false';
    this.fetchFn = options.fetchFn ?? fetch;
  }

  private async fetchWithLimits(url: string, accept: string): Promise<{ status: number; text: string; finalUrl: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        headers: { 'User-Agent': LOCAL_SCRAPER_USER_AGENT, Accept: accept },
        signal: controller.signal,
        redirect: 'follow',
      });
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength > this.maxBytes) {
        throw new Error(`resposta excede o limite de ${this.maxBytes} bytes (${buffer.byteLength})`);
      }
      return { status: response.status, text: new TextDecoder('utf-8').decode(buffer), finalUrl: response.url || url };
    } finally {
      clearTimeout(timer);
    }
  }

  async scrape(url: string, sourceDef?: Partial<WebSourceDefinition>): Promise<ScrapedDocument> {
    const parsed = new URL(url);
    if (this.respectRobots) {
      try {
        const robots = await this.fetchWithLimits(`${parsed.origin}/robots.txt`, 'text/plain');
        if (robots.status === 200 && !isPathAllowedByRobots(robots.text, parsed.pathname)) {
          throw new Error(`[Ingestão Local] robots.txt de ${parsed.origin} proíbe ${parsed.pathname}; respeitando e não raspando.`);
        }
      } catch (err: any) {
        if (String(err.message).includes('robots.txt')) throw err;
        console.warn(`[Ingestão Local]: robots.txt inacessível em ${parsed.origin} (${err.message}); prosseguindo com cautela.`);
      }
    }

    const { status, text: html, finalUrl } = await this.fetchWithLimits(url, 'text/html,application/xhtml+xml');
    if (status < 200 || status >= 300) {
      throw new Error(`[Ingestão Local] Falha ao buscar ${url} (HTTP ${status})`);
    }

    const extracted = extractArticleFromHtml(html, finalUrl);
    const quality = assessContentQuality(extracted.markdown, this.minContentChars);
    if (!quality.ok) {
      throw new Error(`[Ingestão Local] Conteúdo insuficiente em ${url}: ${quality.reason}.`);
    }

    const sanitization = sanitizeScrapedContent(extracted.markdown);
    if (sanitization.injectionDetected) {
      console.warn(`🛡️ [Sanitizador]: Ameaças de Prompt Injection neutralizadas na URL ${url}:`, sanitization.threats);
    }

    return {
      sourceId: sourceDef?.id || 'custom-web',
      url,
      title: extracted.title || sourceDef?.name || url,
      rawContent: extracted.markdown,
      sanitizedContent: sanitization.sanitized,
      sanitization,
      metadata: { ingestion: 'local-readability', finalUrl, domain: sourceDef?.domain, subdomain: sourceDef?.subdomain },
      scrapedAt: new Date().toISOString(),
    };
  }
}
