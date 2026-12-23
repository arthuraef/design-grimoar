import fs from 'node:fs';
import path from 'node:path';
import { ConceptLock, conceptKey, listPublishedConcepts } from './concept-lock.js';

/**
 * Fila editorial por domínio: taxonomia/fila.json é o plano versionado.
 * População equilibrada (decisão de Arthur, 18/12/2026): cada rodada escolhe
 * o domínio com MENOS verbetes únicos publicados, para os 7 domínios
 * crescerem por igual em vez de esgotar o 01 antes de tocar nos demais.
 * Desempate pela ordem dos domínios (01→07) e pela ordem da fila.
 */

export interface FilaCandidate {
  conceito: string;
  url: string | null;
  fonte: string;
  sourceId: string;
  dominio: string;
  subdominio: string;
  status: 'concluido' | 'pendente' | 'fonte-pendente-verificacao' | 'despublicado';
  /** Motivo registrado (ex.: despublicado em 23/12/2026). */
  nota?: string;
  isAudio?: boolean;
}

export interface FilaDomain {
  dominio: string;
  candidatos: FilaCandidate[];
}

export interface Fila {
  versao: number;
  descricao?: string;
  dominios: FilaDomain[];
}

export function loadFila(filaPath: string = path.resolve('taxonomia/fila.json')): Fila | null {
  if (!fs.existsSync(filaPath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(filaPath, 'utf-8'));
    if (!Array.isArray(parsed.dominios)) return null;
    return parsed as Fila;
  } catch (err: any) {
    console.warn(`[Fila]: Erro ao ler ${filaPath}: ${err.message}. Usando fila canônica legada.`);
    return null;
  }
}

export interface NextCandidatesResult {
  candidates: FilaCandidate[];
  dominioAtual: string | null;
  /** Domínios esgotados nesta seleção (para reposição assistida). */
  dominiosEsgotados: string[];
  /** Candidatos barrados pela trava anti-duplicação. */
  barradosPorDuplicacao: string[];
}

/**
 * Verbetes únicos publicados por domínio (duplicatas contam uma vez).
 */
export function publishedCountByDomain(taxonomyDir: string = 'taxonomia'): Map<string, number> {
  const seen = new Set<string>();
  const counts = new Map<string, number>();
  for (const concept of listPublishedConcepts(taxonomyDir)) {
    if (!/^\d{2}-/.test(concept.domain)) continue; // ignora arquivos soltos na raiz
    const key = conceptKey(concept.title);
    if (seen.has(key)) continue;
    seen.add(key);
    counts.set(concept.domain, (counts.get(concept.domain) ?? 0) + 1);
  }
  return counts;
}

/**
 * Seleciona os próximos candidatos equilibrando os domínios: sempre o
 * domínio com menos verbetes publicados primeiro, respeitando a trava
 * anti-duplicação e a quarentena (chave por conceito+URL).
 */
export function selectNextCandidates(
  fila: Fila,
  batchSize: number,
  options: {
    conceptLock?: ConceptLock;
    isQuarantined?: (key: string) => boolean;
    publishedCounts?: Map<string, number>;
    /** URL já processada/publicada: candidato sai da fila mesmo se o
     * título publicado divergir do conceito (ex.: Feedback & Haptics
     * publicado como System Feedback republicava em loop). */
    isProcessedUrl?: (url: string) => boolean;
  } = {}
): NextCandidatesResult {
  const lock = options.conceptLock ?? new ConceptLock();
  const isQuarantined = options.isQuarantined ?? (() => false);
  const isProcessedUrl = options.isProcessedUrl ?? (() => false);
  const counts = new Map(options.publishedCounts ?? publishedCountByDomain());
  const candidates: FilaCandidate[] = [];
  const barrados: string[] = [];

  const ordered = [...fila.dominios].sort((a, b) => a.dominio.localeCompare(b.dominio));

  // Elegíveis por domínio, na ordem da fila
  const eligible = new Map<string, FilaCandidate[]>();
  for (const domain of ordered) {
    const list: FilaCandidate[] = [];
    for (const candidate of domain.candidatos) {
      // Só 'pendente' é elegível: concluido/despublicado/fonte-pendente nunca republicam.
      if (candidate.status !== 'pendente' || !candidate.url) continue;
      if (isProcessedUrl(candidate.url)) {
        barrados.push(candidate.conceito);
        continue;
      }
      if (lock.isPublished(candidate.conceito)) {
        barrados.push(candidate.conceito);
        continue;
      }
      if (isQuarantined(quarantineKey(candidate))) continue;
      list.push(candidate);
    }
    eligible.set(domain.dominio, list);
  }

  const dominiosEsgotados = ordered
    .filter((d) => (eligible.get(d.dominio) ?? []).length === 0)
    .map((d) => d.dominio);

  while (candidates.length < batchSize) {
    // Domínio com menos publicados (desempate: ordem 01→07)
    let best: string | null = null;
    for (const domain of ordered) {
      if ((eligible.get(domain.dominio) ?? []).length === 0) continue;
      if (best === null || (counts.get(domain.dominio) ?? 0) < (counts.get(best) ?? 0)) {
        best = domain.dominio;
      }
    }
    if (best === null) break;
    const candidate = eligible.get(best)!.shift()!;
    candidates.push(candidate);
    counts.set(best, (counts.get(best) ?? 0) + 1);
  }

  return {
    candidates,
    dominioAtual: candidates[0]?.dominio ?? null,
    dominiosEsgotados,
    barradosPorDuplicacao: barrados,
  };
}

export function quarantineKey(candidate: Pick<FilaCandidate, 'url' | 'conceito'>): string {
  return `${candidate.url}#${candidate.conceito}`;
}

/** Resumo da fila por domínio para relatório de saúde. */
export function filaSummary(fila: Fila): Array<{ dominio: string; total: number; concluidos: number; pendentes: number; fontePendente: number }> {
  return fila.dominios.map((d) => ({
    dominio: d.dominio,
    total: d.candidatos.length,
    concluidos: d.candidatos.filter((c) => c.status === 'concluido').length,
    pendentes: d.candidatos.filter((c) => c.status === 'pendente').length,
    fontePendente: d.candidatos.filter((c) => c.status === 'fonte-pendente-verificacao').length,
  }));
}

/**
 * Marca o candidato da URL como concluído na fila versionada. Sem isto,
 * conceito publicado com título divergente nunca saía da fila e era
 * republicado a cada rodada, travando a população dos outros domínios.
 * Retorna true se algo mudou.
 */
export function markCandidateConcluido(
  url: string,
  filaPath: string = path.resolve('taxonomia/fila.json')
): boolean {
  const fila = loadFila(filaPath);
  if (!fila) return false;
  const clean = (u: string) => u.trim().toLowerCase().replace(/\/+$/, '');
  let changed = false;
  for (const domain of fila.dominios) {
    for (const candidate of domain.candidatos) {
      if (candidate.url && clean(candidate.url) === clean(url) && candidate.status !== 'concluido') {
        candidate.status = 'concluido';
        changed = true;
      }
    }
  }
  if (changed) {
    const tmp = `${filaPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(fila, null, 2) + '\n', 'utf-8');
    fs.renameSync(tmp, filaPath);
  }
  return changed;
}

export interface ExpectedDomain {
  dominio?: string;
  subdominio?: string;
  /** Conceito do candidato: título gerado divergente bloqueia. */
  conceito?: string;
}

/**
 * O domínio do candidato da fila é a verdade editorial — nunca o que o
 * LLM retorna. Incidente 23/12/2026: expectedDomain era definido na
 * seleção e nunca consumido; o lexicógrafo arquivava quase tudo em
 * 02-ux-interaction-design (User Interview/Usability Testing do 05,
 * Artificial Intelligence do 07, Spatial Layout do 03...), então o
 * balanceamento existia na fila mas nunca aparecia no site.
 * Reescreve domain/subdomain no frontmatter e no objeto, de forma
 * determinística, antes da publicação.
 */
export function forceFilaDomain<T extends { domain: string; subdomain: string }>(
  markdown: string,
  frontmatter: T,
  expected: ExpectedDomain | undefined
): { markdown: string; frontmatter: T; changed: boolean } {
  if (!expected?.dominio && !expected?.subdominio) {
    return { markdown, frontmatter, changed: false };
  }
  const next = { ...frontmatter };
  let changed = false;
  if (expected.dominio && next.domain !== expected.dominio) {
    next.domain = expected.dominio;
    changed = true;
  }
  if (expected.subdominio && next.subdomain !== expected.subdominio) {
    next.subdomain = expected.subdominio;
    changed = true;
  }
  if (!changed) return { markdown, frontmatter: next, changed: false };

  const setField = (md: string, field: string, value: string): string => {
    const re = new RegExp(`^(${field}:\\s*)["']?[^"'\\n]*["']?\\s*$`, 'm');
    if (re.test(md)) return md.replace(re, `$1"${value}"`);
    // Sem o campo: insere logo após a abertura do frontmatter.
    return md.replace(/^---\n/, `---\n${field}: "${value}"\n`);
  };
  let out = markdown;
  if (expected.dominio) out = setField(out, 'domain', expected.dominio);
  if (expected.subdominio) out = setField(out, 'subdomain', expected.subdominio);
  return { markdown: out, frontmatter: next, changed: true };
}
