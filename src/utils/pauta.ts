import fs from 'node:fs';
import path from 'node:path';
import { atomicWriteJsonSync } from './resiliencia.js';
import { isFixtureUrl } from './publicacao.js';

/**
 * Pauta editorial (redação com editor, 23/12/2026): a entrada do
 * pipeline é humana. Arthur registra em taxonomia/pauta.json o
 * conceito, a pergunta que o verbete responde, a fonte primária, a
 * fonte secundária e a nota do curador. O pipeline só consome item
 * 'pronta' — pergunta + fontes + nota_curador preenchidos.
 *
 * A fila.json virou banco de sugestões para montar pauta: a seleção
 * automática dela está DESLIGADA (não existe mais selectNextCandidates
 * no caminho do pipeline; ver src/utils/fila.ts).
 *
 * Domínios 03–07 congelados até a prova de formato (plano §7):
 * pauta fora de 01/02 é rejeitada pela seleção, mesmo 'pronta'.
 * Descongelar é decisão de Arthur: tirar o domínio de
 * DOMINIOS_CONGELADOS (e de pauta.json) numa mudança revisada.
 */

export const DOMINIOS_ATIVOS = [
  '01-psicologia-cognitiva',
  '02-ux-interaction-design',
] as const;

export const DOMINIOS_CONGELADOS = [
  '03-ui-visual-design',
  '04-design-systems',
  '05-product-design-strategy',
  '06-designops-engineering',
  '07-ia-e-design',
] as const;

export type PautaStatus = 'aguardando-nota' | 'pronta' | 'em-pr' | 'publicada';

export interface PautaFonte {
  titulo: string;
  url: string;
  doi?: string | null;
  /** Ex.: "sugestao-a-aprovar (fila.json)" enquanto Arthur não aprovou. */
  status?: string;
}

export interface PautaItem {
  conceito: string;
  slug: string;
  pergunta: string | null;
  pergunta_status?: string;
  fonte_primaria: PautaFonte | null;
  fonte_primaria_status?: string;
  fonte_secundaria: PautaFonte | null;
  fonte_secundaria_status?: string;
  dominio: string;
  subdominio: string;
  /** Texto de Arthur (2–5 linhas). Nunca escrito pelo LLM. */
  nota_curador: string | null;
  status: PautaStatus;
}

export interface Pauta {
  versao: number;
  descricao?: string;
  dominios_congelados?: string[];
  itens: PautaItem[];
}

export function slugifyConceito(conceito: string): string {
  return conceito
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function loadPauta(pautaPath: string = path.resolve('taxonomia/pauta.json')): Pauta | null {
  if (!fs.existsSync(pautaPath)) return null;
  const parsed = JSON.parse(fs.readFileSync(pautaPath, 'utf-8'));
  if (!Array.isArray(parsed.itens)) {
    throw new Error(`[Pauta]: ${pautaPath} sem array "itens" — pauta inválida, rodada encerrada sem publicar.`);
  }
  return parsed as Pauta;
}

/**
 * O que falta para o item poder ser consumido. Lista vazia = pronto.
 * 'pronta' no status não basta: pergunta, pelo menos uma fonte real
 * (primária ou secundária com URL não-fixture) e nota do curador são
 * conferidos no conteúdo — status editado à mão sem preencher os
 * campos não fura a trava.
 */
export function pendenciasDaPauta(item: PautaItem): string[] {
  const pendencias: string[] = [];
  if (!item.conceito?.trim()) pendencias.push('conceito vazio');
  if (!item.slug?.trim()) pendencias.push('slug vazio');
  if (!item.pergunta?.trim()) pendencias.push('pergunta não preenchida');
  const fontes = [item.fonte_primaria, item.fonte_secundaria].filter(Boolean) as PautaFonte[];
  if (fontes.length === 0) {
    pendencias.push('nenhuma fonte definida (primária/secundária null — a definir por Arthur)');
  }
  for (const fonte of fontes) {
    if (!fonte.url?.trim()) pendencias.push(`fonte "${fonte.titulo}" sem URL`);
    else if (isFixtureUrl(fonte.url)) pendencias.push(`fonte de fixture bloqueada: ${fonte.url}`);
  }
  if (!item.nota_curador?.trim()) {
    pendencias.push('nota_curador vazia (texto de Arthur; sem nota o verbete não sai de rascunho nem abre PR)');
  }
  if ((DOMINIOS_CONGELADOS as readonly string[]).includes(item.dominio)) {
    pendencias.push(
      `domínio ${item.dominio} congelado até a prova de formato (só 01/02 entram; descongelar é decisão de Arthur)`
    );
  } else if (!(DOMINIOS_ATIVOS as readonly string[]).includes(item.dominio)) {
    pendencias.push(`domínio desconhecido: ${item.dominio}`);
  }
  return pendencias;
}

export function pautaPronta(item: PautaItem): boolean {
  return item.status === 'pronta' && pendenciasDaPauta(item).length === 0;
}

export interface SelecaoPauta {
  /** Item escolhido (lote de 1) ou null se nenhum está pronto. */
  item: PautaItem | null;
  /** Por que cada item não-pronto ficou de fora (para o relatório). */
  rejeitados: Array<{ conceito: string; status: string; motivos: string[] }>;
}

/**
 * Seleção da rodada diária: lote máximo de 1, na ordem da pauta
 * (a ordem é decisão editorial de Arthur, não balanceamento
 * automático). Item 'em-pr'/'publicada' nunca reentra.
 */
export function selectNextPautaItem(pauta: Pauta): SelecaoPauta {
  const rejeitados: SelecaoPauta['rejeitados'] = [];
  for (const item of pauta.itens) {
    if (item.status === 'em-pr' || item.status === 'publicada') {
      rejeitados.push({ conceito: item.conceito, status: item.status, motivos: [`status ${item.status}: já está em PR ou publicado`] });
      continue;
    }
    const pendencias = pendenciasDaPauta(item);
    if (item.status !== 'pronta') {
      rejeitados.push({
        conceito: item.conceito,
        status: item.status,
        motivos: [`status "${item.status}" (só "pronta" é consumido)`, ...pendencias],
      });
      continue;
    }
    if (pendencias.length > 0) {
      rejeitados.push({ conceito: item.conceito, status: item.status, motivos: pendencias });
      continue;
    }
    return { item, rejeitados };
  }
  return { item: null, rejeitados };
}

/**
 * Atualiza o status de um item na pauta versionada (escrita atômica).
 * Usado pela etapa de PR para marcar 'em-pr' dentro da branch do
 * verbete — o merge de Arthur traz a mudança para o main.
 */
export function markPautaStatus(
  slug: string,
  status: PautaStatus,
  pautaPath: string = path.resolve('taxonomia/pauta.json')
): boolean {
  const pauta = loadPauta(pautaPath);
  if (!pauta) return false;
  const item = pauta.itens.find((i) => i.slug === slug);
  if (!item || item.status === status) return false;
  item.status = status;
  atomicWriteJsonSync(pautaPath, pauta);
  return true;
}

/** Fontes efetivas do item, na ordem primária → secundária. */
export function fontesDaPauta(item: PautaItem): Array<{ tipo: 'primaria' | 'secundaria'; fonte: PautaFonte }> {
  const out: Array<{ tipo: 'primaria' | 'secundaria'; fonte: PautaFonte }> = [];
  if (item.fonte_primaria) out.push({ tipo: 'primaria', fonte: item.fonte_primaria });
  if (item.fonte_secundaria) out.push({ tipo: 'secundaria', fonte: item.fonte_secundaria });
  return out;
}
