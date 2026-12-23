import fs from 'node:fs';
import path from 'node:path';
import { conceptKey, listPublishedConcepts } from './concept-lock.js';

/**
 * Banco de sugestões editorial (antes "fila"): taxonomia/fila.json
 * guarda candidatos e fontes para Arthur montar a pauta
 * (taxonomia/pauta.json). A SELEÇÃO AUTOMÁTICA ESTÁ DESLIGADA desde
 * 23/12/2026 (redação com editor): nada aqui dispara publicação,
 * balanceamento ou rodada — quem decide o próximo verbete é a pauta.
 * Este módulo só lê o banco e resume para o relatório de saúde.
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
    console.warn(`[Banco de sugestões]: Erro ao ler ${filaPath}: ${err.message}.`);
    return null;
  }
}

/** Resumo do banco de sugestões por domínio para relatório de saúde. */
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
 * Verbetes únicos publicados por domínio (duplicatas contam uma vez).
 * Contagem única para o relatório — não é meta nem gatilho.
 */
export function publishedCountByDomain(taxonomyDir: string = 'taxonomia'): Map<string, number> {
  const seen = new Set<string>();
  const counts = new Map<string, number>();
  for (const concept of listPublishedConcepts(taxonomyDir)) {
    if (!/^\d{2}-/.test(concept.domain)) continue;
    const key = conceptKey(concept.title);
    if (seen.has(key)) continue;
    seen.add(key);
    counts.set(concept.domain, (counts.get(concept.domain) ?? 0) + 1);
  }
  return counts;
}
