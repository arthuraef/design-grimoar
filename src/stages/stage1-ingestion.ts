import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { LocalScraperClient } from '../plugins/plugin-ingestor/local-scraper.js';
import { FirecrawlScraperClient, ScrapedDocument } from '../plugins/plugin-ingestor/firecrawl-mcp.js';
import { isDeferredError, isRobotsDisallowed } from '../utils/resiliencia.js';
import { PautaItem, fontesDaPauta } from '../utils/pauta.js';
import { normalizeConcept } from '../utils/concept-lock.js';

/**
 * ETAPA 1 — Ingestão das fontes da pauta (redação com editor).
 *
 * - Lê SÓ as URLs que Arthur pôs na pauta (primária/secundária).
 * - Guarda o texto lido em taxonomia/_staging/<slug>/fonte.md com
 *   URL, tipo, data de acesso (código) e hash — é contra esse texto
 *   que os trechos das afirmações são conferidos depois.
 * - Página vazia/curta ou fora do tema encerra a rodada SEM chamar
 *   LLM (FonteInvalidaError): não se gasta modelo com fonte ruim.
 * - Menor privilégio por desenho: esta etapa não lê GITHUB_TOKEN nem
 *   nenhuma credencial de escrita; no workflow ela roda num job com
 *   permissions somente de leitura (ver workflows-preparados/). Quem
 *   abre PR é a etapa 5, que não lê a web.
 */

export class FonteInvalidaError extends Error {
  readonly fonteInvalida = true;
  constructor(message: string) {
    super(message);
    this.name = 'FonteInvalidaError';
  }
}

export function isFonteInvalida(err: unknown): err is FonteInvalidaError {
  return Boolean(err && typeof err === 'object' && (err as any).fonteInvalida === true);
}

export interface FonteIngerida {
  tipo: 'primaria' | 'secundaria';
  titulo: string;
  url: string;
  doi?: string;
  acessadoEm: string; // YYYY-MM-DD, gravado pelo código
  texto: string;
  hash: string; // sha256 do texto normalizado (manutenção semanal)
}

export type ScrapeFn = (url: string) => Promise<Pick<ScrapedDocument, 'sanitizedContent' | 'title'>>;

/** Scrape padrão: local primeiro, Firecrawl só como reserva. */
export function scrapePadrao(): ScrapeFn {
  const local = new LocalScraperClient();
  const firecrawl = new FirecrawlScraperClient({
    allowTestFallback: process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_FALLBACKS === 'true',
  });
  return async (url: string) => {
    try {
      return await local.scrape(url);
    } catch (localErr: any) {
      // Robots proibiu ou host pediu pausa: reserva contornaria a
      // proibição/pausa do site — propaga (adiamento, não falha).
      if (isRobotsDisallowed(localErr) || isDeferredError(localErr)) throw localErr;
      console.warn(`⚠️ [Ingestão]: local insuficiente (${localErr.message}). Tentando reserva Firecrawl...`);
      return firecrawl.scrape(url);
    }
  };
}

const MIN_CHARS_FONTE = 400;

/**
 * A página fala do conceito? Conferência determinística barata:
 * alguma palavra distintiva do conceito (≥4 letras, sem acento)
 * aparece no texto. Fora do tema = encerra sem LLM; Arthur troca a
 * fonte na pauta.
 */
export function fonteFalaDoConceito(conceito: string, texto: string): boolean {
  const textoNorm = ` ${normalizeConcept(texto)} `;
  const palavras = normalizeConcept(conceito)
    .split(' ')
    .filter((w) => w.length >= 4 && !['law', 'rule', 'effect', 'model'].includes(w));
  const distintivas = palavras.length > 0 ? palavras : normalizeConcept(conceito).split(' ');
  return distintivas.some((w) => textoNorm.includes(w));
}

export function hashDoTexto(texto: string): string {
  return crypto.createHash('sha256').update(normalizeConcept(texto)).digest('hex');
}

export interface IngestaoResultado {
  fontes: FonteIngerida[];
  stagingDir: string;
  fontePath: string;
}

export async function ingerirFontesDaPauta(
  item: PautaItem,
  options: {
    scrapeFn?: ScrapeFn;
    taxonomyDir?: string;
    now?: Date;
    minChars?: number;
  } = {}
): Promise<IngestaoResultado> {
  const scrape = options.scrapeFn ?? scrapePadrao();
  const now = options.now ?? new Date();
  const acessadoEm = now.toISOString().slice(0, 10);
  const minChars = options.minChars ?? MIN_CHARS_FONTE;
  const fontes: FonteIngerida[] = [];

  for (const { tipo, fonte } of fontesDaPauta(item)) {
    console.log(`📥 [Ingestão]: fonte ${tipo} de "${item.conceito}": ${fonte.url}`);
    const doc = await scrape(fonte.url);
    const texto = (doc.sanitizedContent || '').trim();
    if (texto.length < minChars) {
      throw new FonteInvalidaError(
        `[Ingestão]: fonte ${tipo} de "${item.conceito}" vazia/curta demais (${texto.length} caracteres < ${minChars}): ${fonte.url}. Rodada encerrada sem LLM; Arthur precisa trocar a fonte na pauta.`
      );
    }
    if (!fonteFalaDoConceito(item.conceito, texto)) {
      throw new FonteInvalidaError(
        `[Ingestão]: fonte ${tipo} de "${item.conceito}" não fala do conceito (fora do tema): ${fonte.url}. Rodada encerrada sem LLM; Arthur precisa trocar a fonte na pauta.`
      );
    }
    fontes.push({
      tipo,
      titulo: fonte.titulo,
      url: fonte.url,
      doi: fonte.doi ?? undefined,
      acessadoEm,
      texto,
      hash: hashDoTexto(texto),
    });
  }

  if (fontes.length === 0) {
    throw new FonteInvalidaError(`[Ingestão]: pauta de "${item.conceito}" sem fonte para ingerir.`);
  }

  const stagingDir = path.join(path.resolve(options.taxonomyDir || 'taxonomia'), '_staging', item.slug);
  fs.mkdirSync(stagingDir, { recursive: true });
  const fontePath = path.join(stagingDir, 'fonte.md');
  fs.writeFileSync(fontePath, renderFonteStaging(item, fontes, now), 'utf-8');
  console.log(`💾 [Ingestão]: ${fontes.length} fonte(s) guardada(s) em ${fontePath}`);
  return { fontes, stagingDir, fontePath };
}

export function renderFonteStaging(item: PautaItem, fontes: FonteIngerida[], now = new Date()): string {
  const blocos = fontes.map((f) =>
    [
      `## Fonte ${f.tipo}: ${f.titulo}`,
      '',
      `- URL: ${f.url}`,
      ...(f.doi ? [`- DOI: ${f.doi}`] : []),
      `- Acessado em: ${f.acessadoEm}`,
      `- Hash do texto (sha256 normalizado): ${f.hash}`,
      '',
      '<!-- inicio-texto-fonte -->',
      f.texto,
      '<!-- fim-texto-fonte -->',
    ].join('\n')
  );
  return [
    `# Fontes ingeridas — ${item.conceito}`,
    '',
    `- Slug: ${item.slug}`,
    `- Pergunta da pauta: ${item.pergunta ?? ''}`,
    `- Ingerido em: ${now.toISOString()} (pelo código, sem LLM)`,
    '',
    'Texto exatamente como lido na ingestão. Os trechos das afirmações',
    'são conferidos contra este arquivo; se a fonte mudar no site, a',
    'manutenção semanal (scripts/verificar-fontes.mjs) acusa pelo hash.',
    '',
    ...blocos,
    '',
  ].join('\n');
}

/**
 * Relê taxonomia/_staging/<slug>/fonte.md (job de redação consome o
 * artefato do job de ingestão sem reler a web).
 */
export function lerFontesDoStaging(
  item: PautaItem,
  options: { taxonomyDir?: string } = {}
): FonteIngerida[] {
  const fontePath = path.join(
    path.resolve(options.taxonomyDir || 'taxonomia'),
    '_staging',
    item.slug,
    'fonte.md'
  );
  if (!fs.existsSync(fontePath)) {
    throw new FonteInvalidaError(
      `[Ingestão]: ${fontePath} não existe — rode a etapa de ingestão antes da redação (no workflow, o job de ingestão entrega o artefato).`
    );
  }
  const conteudo = fs.readFileSync(fontePath, 'utf-8');
  const fontes: FonteIngerida[] = [];
  const re = /## Fonte (primaria|secundaria): (.+)\n\n- URL: (\S+)\n(?:- DOI: (\S+)\n)?- Acessado em: (\S+)\n- Hash do texto \(sha256 normalizado\): (\S+)\n\n<!-- inicio-texto-fonte -->\n([\s\S]*?)\n<!-- fim-texto-fonte -->/g;
  for (const m of conteudo.matchAll(re)) {
    fontes.push({
      tipo: m[1] as 'primaria' | 'secundaria',
      titulo: m[2].trim(),
      url: m[3],
      doi: m[4],
      acessadoEm: m[5],
      hash: m[6],
      texto: m[7],
    });
  }
  if (fontes.length === 0) {
    throw new FonteInvalidaError(`[Ingestão]: nenhum bloco de fonte legível em ${fontePath}.`);
  }
  return fontes;
}
