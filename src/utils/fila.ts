import fs from 'node:fs';
import path from 'node:path';
import { ConceptLock } from './concept-lock.js';

/**
 * Fila editorial por domínio (Fase 2): taxonomia/fila.json é o plano
 * versionado. Ordem estrita 01→07: só avança de domínio quando os
 * candidatos pendentes do domínio atual terminam ou entram em quarentena.
 */

export interface FilaCandidate {
  conceito: string;
  url: string | null;
  fonte: string;
  sourceId: string;
  dominio: string;
  subdominio: string;
  status: 'concluido' | 'pendente' | 'fonte-pendente-verificacao';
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
 * Seleciona os próximos candidatos respeitando a ordem por domínio,
 * a trava anti-duplicação e a quarentena (chave por conceito+URL).
 */
export function selectNextCandidates(
  fila: Fila,
  batchSize: number,
  options: {
    conceptLock?: ConceptLock;
    isQuarantined?: (key: string) => boolean;
  } = {}
): NextCandidatesResult {
  const lock = options.conceptLock ?? new ConceptLock();
  const isQuarantined = options.isQuarantined ?? (() => false);
  const candidates: FilaCandidate[] = [];
  const dominiosEsgotados: string[] = [];
  const barrados: string[] = [];
  let dominioAtual: string | null = null;

  const ordered = [...fila.dominios].sort((a, b) => a.dominio.localeCompare(b.dominio));
  for (const domain of ordered) {
    let domainHasPending = false;
    for (const candidate of domain.candidatos) {
      if (candidate.status === 'concluido') continue;
      if (candidate.status === 'fonte-pendente-verificacao' || !candidate.url) continue;
      if (lock.isPublished(candidate.conceito)) {
        barrados.push(candidate.conceito);
        continue;
      }
      if (isQuarantined(quarantineKey(candidate))) continue;
      domainHasPending = true;
      if (candidates.length < batchSize) {
        candidates.push(candidate);
        dominioAtual = domain.dominio;
      }
    }
    if (candidates.length >= batchSize) break;
    if (!domainHasPending) {
      dominiosEsgotados.push(domain.dominio);
      continue;
    }
    // Domínio atual ainda tem pendentes: ordem estrita, não avança.
    if (candidates.length > 0) break;
  }
  return { candidates, dominioAtual, dominiosEsgotados, barradosPorDuplicacao: barrados };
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
