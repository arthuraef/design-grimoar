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
 * Domínios descongelados com rodízio (decisão de Arthur,
 * 27/12/2026): um verbete de domínio diferente por dia; um domínio
 * só volta a ser elegível depois que os sete tiverem um verbete
 * novo no ciclo. Research conta como parte do 05. A pauta de
 * expansão de 80 verbetes é backlog (taxonomia/backlog.json),
 * não entrada do pipeline.
 */

export const DOMINIOS = [
  '01-psicologia-cognitiva',
  '02-ux-interaction-design',
  '03-ui-visual-design',
  '04-design-systems',
  '05-product-design-strategy',
  '06-designops-engineering',
  '07-ia-e-design',
] as const;

/** Nome de exibição por domínio (pauta de Arthur, 27/12/2026).
 * O diretório/URL não muda: 03 e 06 mantêm o slug histórico. */
export const DOMINIO_NOMES: Record<string, string> = {
  '01-psicologia-cognitiva': 'Psicologia Cognitiva',
  '02-ux-interaction-design': 'UX & Interaction Design',
  '03-ui-visual-design': 'Visual Design',
  '04-design-systems': 'Design Systems & Governance',
  '05-product-design-strategy': 'Product Strategy & Discovery',
  '06-designops-engineering': 'Componentes',
  '07-ia-e-design': 'Inteligência Artificial & Design',
};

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
  /** Data (YYYY-MM-DD) em que o PR abriu, escrita pelo código ao
   * marcar 'em-pr'. Ordena o histórico do rodízio. */
  pr_aberto_em?: string;
}

export interface Pauta {
  versao: number;
  descricao?: string;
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
  if (!(DOMINIOS as readonly string[]).includes(item.dominio)) {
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
 * Rodízio de domínios (Arthur, 27/12/2026): um verbete de domínio
 * diferente por dia; domínio só repete depois que os sete tiverem
 * um verbete novo no ciclo. Determinístico a partir do estado: o
 * histórico é a sequência de itens 'em-pr'/'publicada' da pauta,
 * ordenada por pr_aberto_em (sem data, vale a ordem na pauta).
 * Percorre o histórico mantendo o conjunto de domínios já servidos
 * no ciclo corrente; ao completar os sete, o ciclo zera. Elegíveis
 * = domínios fora do conjunto. Sem histórico, todos elegíveis.
 */
export function dominiosElegiveis(pauta: Pauta): string[] {
  const historico = pauta.itens
    .map((item, ordem) => ({ item, ordem }))
    .filter(({ item }) => item.status === 'em-pr' || item.status === 'publicada')
    .sort((a, b) => {
      const da = a.item.pr_aberto_em ?? '';
      const db = b.item.pr_aberto_em ?? '';
      return da === db ? a.ordem - b.ordem : da.localeCompare(db);
    });
  const servidos = new Set<string>();
  for (const { item } of historico) {
    if (!(DOMINIOS as readonly string[]).includes(item.dominio)) continue;
    servidos.add(item.dominio);
    if (servidos.size === DOMINIOS.length) servidos.clear();
  }
  return DOMINIOS.filter((d) => !servidos.has(d));
}

/**
 * Seleção da rodada diária: lote máximo de 1, na ordem da pauta
 * (a ordem é decisão editorial de Arthur), respeitando o rodízio:
 * item 'pronta' de domínio já servido no ciclo espera os demais
 * domínios terem o seu. Item 'em-pr'/'publicada' nunca reentra.
 */
export function selectNextPautaItem(pauta: Pauta): SelecaoPauta {
  const rejeitados: SelecaoPauta['rejeitados'] = [];
  const elegiveis = dominiosElegiveis(pauta);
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
    if (!elegiveis.includes(item.dominio)) {
      rejeitados.push({
        conceito: item.conceito,
        status: item.status,
        motivos: [
          `rodízio: domínio ${item.dominio} já teve verbete novo neste ciclo; ` +
            `aguardando ${elegiveis.join(', ') || 'fechar o ciclo'}`,
        ],
      });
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
  if (status === 'em-pr' && !item.pr_aberto_em) {
    item.pr_aberto_em = new Date().toISOString().slice(0, 10);
  }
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
