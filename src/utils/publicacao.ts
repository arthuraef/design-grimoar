import * as yaml from 'yaml';
import { conceptKey } from './concept-lock.js';
import { extractFrontmatterAndBody, VerbeteFrontmatter } from '../schema.js';
import type { PautaItem } from './pauta.js';
import { fontesDaPauta } from './pauta.js';

/**
 * Travas determinísticas de publicação (correção 23/12/2026, análise
 * externa): o LLM escreve o texto; o CÓDIGO grava datas, URL da fonte
 * ingerida e bloco de auditoria, e bloqueia título divergente do
 * candidato da fila e fonte de fixture (example.com). Incidentes:
 * "Material Design" publicado no lugar de "Elevation and Surface
 * Light"; "Cognitive Load" no ar com fonte https://example.com/sweller;
 * datas 2026-11-06 copiadas do exemplo literal do prompt.
 */

const FIXTURE_HOSTS = new Set([
  'example.com', 'example.org', 'example.net', 'exemplo.com',
  'localhost', '127.0.0.1', '0.0.0.0', '::1',
]);

export function isFixtureUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return FIXTURE_HOSTS.has(host) || host.endsWith('.example') || host.endsWith('.test') || host.endsWith('.invalid');
  } catch {
    return false;
  }
}

/** Título gerado deve ser o conceito do candidato (comparação normalizada). */
export function titleMatchesCandidate(title: string, candidate: string): boolean {
  const key = (v: string) => conceptKey(v.replace(/['’]s\b/gi, ''));
  return key(title) === key(candidate) || conceptKey(title) === conceptKey(candidate);
}

export interface DeterministicMetadataInput {
  sourceUrl: string;
  sourceTitle?: string;
  now?: Date;
  auditAnchors?: string[];
  claimsAudited?: NonNullable<VerbeteFrontmatter['audit']>['claims_audited'];
  attemptsUsed?: number;
}

/**
 * Reescreve no markdown (e no objeto) os campos que nunca podem vir do
 * LLM: created_at/updated_at, sources (só a fonte realmente ingerida)
 * e audit (auditor é um LLM verificador, não "a academia").
 */
export function applyDeterministicMetadata(
  markdown: string,
  frontmatter: VerbeteFrontmatter,
  input: DeterministicMetadataInput
): { markdown: string; frontmatter: VerbeteFrontmatter } {
  const now = input.now ?? new Date();
  const iso = now.toISOString();
  const next: VerbeteFrontmatter = {
    ...frontmatter,
    status: 'canonical',
    created_at: iso,
    updated_at: iso,
    sources: [{
      title: input.sourceTitle || frontmatter.title,
      url: input.sourceUrl,
      type: 'article',
      accessed_at: iso.slice(0, 10),
    }],
    audit: {
      status: 'APPROVED',
      auditor: 'llm-auditor-v1',
      audited_at: iso,
      academic_anchor_added: input.auditAnchors ?? frontmatter.audit?.academic_anchor_added ?? [],
      claims_audited: input.claimsAudited ?? frontmatter.audit?.claims_audited,
      notes: `Aprovado pelo auditor LLM contra a fonte ingerida${input.attemptsUsed ? ` (tentativa ${input.attemptsUsed})` : ''}; metadados gravados pelo código.`,
    },
  };
  const { body } = extractFrontmatterAndBody(markdown);
  const fmYaml = yaml.stringify(next, { lineWidth: 0 });
  return { markdown: `---\n${fmYaml}---\n\n${body.replace(/^\n+/, '')}`, frontmatter: next };
}

/** Última trava antes do publisher: lança com o motivo do bloqueio. */
export function assertPublishable(
  frontmatter: VerbeteFrontmatter,
  expected: { conceito?: string; sourceUrl?: string }
): void {
  if (expected.sourceUrl && isFixtureUrl(expected.sourceUrl)) {
    throw new Error(`[Trava de publicação]: fonte de fixture bloqueada (${expected.sourceUrl}).`);
  }
  for (const source of frontmatter.sources ?? []) {
    if (isFixtureUrl(source.url)) {
      throw new Error(`[Trava de publicação]: fonte de fixture no frontmatter bloqueada (${source.url}).`);
    }
  }
  if (expected.conceito && !titleMatchesCandidate(frontmatter.title, expected.conceito)) {
    throw new Error(
      `[Trava de publicação]: título gerado "${frontmatter.title}" diverge do candidato da fila "${expected.conceito}". Publicação bloqueada.`
    );
  }
}

/* ------------------------------------------------------------------ */
/* Redação com editor (23/12/2026)                                     */
/* ------------------------------------------------------------------ */

export const PLACEHOLDER_NOTA_CURADOR = '{{NOTA_CURADOR}}';

export interface RedacaoMetadataInput {
  item: PautaItem;
  /** Data de acesso por URL, gravada na ingestão (código). */
  acessadoEmPorUrl: Record<string, string>;
  afirmacoesConferidas: string; // "n/total"
  now?: Date;
}

/**
 * Monta o frontmatter do verbete da redação: TUDO que é fato de
 * registro vem do código/pauta — título, slug, domínio, pergunta,
 * fontes (URLs da pauta + acessado_em da ingestão), nota do curador
 * (texto de Arthur), datas, status 'rascunho' e bloco verificacao.
 * Do LLM só sobrevivem os campos editoriais (summary, tags, aliases,
 * forca_evidencia + nota, âncoras, relações), que Arthur revisa no PR.
 * O bloco legado `audit` e `sources` são removidos: verbete novo não
 * carrega selo de auditoria nem fonte inventada.
 *
 * No corpo, a seção "Nota do curador" é preenchida pelo código com o
 * texto da pauta (placeholder {{NOTA_CURADOR}} ou conteúdo que o LLM
 * tenha escrito ali — sempre substituído).
 */
export function applyRedacaoMetadata(
  markdown: string,
  frontmatter: VerbeteFrontmatter,
  input: RedacaoMetadataInput
): { markdown: string; frontmatter: VerbeteFrontmatter } {
  const { item } = input;
  if (!item.nota_curador?.trim()) {
    throw new Error(
      `[Redação]: "${item.conceito}" sem nota_curador na pauta — sem a nota de Arthur o verbete não sai de rascunho nem abre PR.`
    );
  }
  const now = input.now ?? new Date();
  const iso = now.toISOString();
  const fontes = fontesDaPauta(item).map(({ tipo, fonte }) => ({
    titulo: fonte.titulo,
    url: fonte.url,
    tipo,
    ...(fonte.doi ? { doi: fonte.doi } : {}),
    acessado_em: input.acessadoEmPorUrl[fonte.url] || iso.slice(0, 10),
  }));

  const next: VerbeteFrontmatter = {
    ...frontmatter,
    title: item.conceito,
    slug: item.slug,
    id: frontmatter.id && frontmatter.id.includes(item.slug) ? frontmatter.id : `${item.slug}-${item.dominio.slice(0, 2)}`,
    domain: item.dominio as VerbeteFrontmatter['domain'],
    subdomain: item.subdominio,
    status: 'rascunho',
    created_at: iso,
    updated_at: iso,
    pergunta: item.pergunta ?? undefined,
    nota_curador: item.nota_curador,
    revisao: { rascunho_ia_em: iso },
    fontes,
    verificacao: {
      afirmacoes_conferidas: input.afirmacoesConferidas,
      verificado_em: iso,
    },
  };
  delete (next as any).audit;
  delete (next as any).sources;
  delete (next as any).provenance;

  const { body } = extractFrontmatterAndBody(markdown);
  const corpo = preencherNotaDoCurador(body, item.nota_curador);
  const fmYaml = yaml.stringify(next, { lineWidth: 0 });
  return { markdown: `---\n${fmYaml}---\n\n${corpo.replace(/^\n+/, '')}`, frontmatter: next };
}

/** Substitui o conteúdo da seção Nota do curador pelo texto da pauta. */
export function preencherNotaDoCurador(body: string, nota: string): string {
  const linhas = body.split('\n');
  const inicio = linhas.findIndex((l) => /^#{1,2}\s+Nota do curador\s*$/i.test(l));
  if (inicio !== -1) {
    let fim = linhas.length;
    for (let i = inicio + 1; i < linhas.length; i++) {
      if (/^#{1,2}\s+/.test(linhas[i])) { fim = i; break; }
    }
    const antes = linhas.slice(0, inicio + 1).join('\n');
    const depois = linhas.slice(fim).join('\n');
    return `${antes}\n\n${nota.trim()}\n${depois ? `\n${depois}` : ''}`;
  }
  if (body.includes(PLACEHOLDER_NOTA_CURADOR)) {
    return body.replaceAll(PLACEHOLDER_NOTA_CURADOR, nota.trim());
  }
  return `${body.replace(/\s+$/, '')}\n\n## Nota do curador\n\n${nota.trim()}\n`;
}

/**
 * Trava de PR pronto: sem nota do curador, sem pergunta, com título
 * divergente da pauta ou fonte fora da pauta, nenhum PR abre.
 */
export function assertProntoParaPr(
  frontmatter: VerbeteFrontmatter,
  item: PautaItem
): void {
  if (!frontmatter.nota_curador?.trim()) {
    throw new Error('[Trava de PR]: nota_curador vazia — o PR não sai de rascunho sem a nota de Arthur.');
  }
  if (frontmatter.nota_curador.trim() !== (item.nota_curador ?? '').trim()) {
    throw new Error('[Trava de PR]: nota_curador do verbete diverge da pauta (a nota é texto de Arthur, nunca do LLM).');
  }
  if (!titleMatchesCandidate(frontmatter.title, item.conceito)) {
    throw new Error(
      `[Trava de PR]: título gerado "${frontmatter.title}" diverge do conceito da pauta "${item.conceito}".`
    );
  }
  const urlsPauta = new Set(fontesDaPauta(item).map(({ fonte }) => fonte.url));
  for (const fonte of frontmatter.fontes ?? []) {
    if (isFixtureUrl(fonte.url)) {
      throw new Error(`[Trava de PR]: fonte de fixture bloqueada (${fonte.url}).`);
    }
    if (!urlsPauta.has(fonte.url)) {
      throw new Error(`[Trava de PR]: fonte fora da pauta no frontmatter (${fonte.url}) — fonte só entra pela pauta de Arthur.`);
    }
  }
  if (frontmatter.status !== 'rascunho') {
    throw new Error(
      `[Trava de PR]: status "${frontmatter.status}" não abre PR; verbete novo entra como "rascunho" e só vira "revisado" no merge de Arthur.`
    );
  }
}

/**
 * Marca o verbete como revisado — chamado no merge do PR (código,
 * nunca LLM): status, revisado_por e revisado_em.
 */
export function marcarRevisado(
  markdown: string,
  frontmatter: VerbeteFrontmatter,
  input: { revisadoPor?: string; now?: Date } = {}
): { markdown: string; frontmatter: VerbeteFrontmatter } {
  if (!frontmatter.nota_curador?.trim()) {
    throw new Error('[Revisão]: sem nota_curador o verbete não pode virar "revisado".');
  }
  const iso = (input.now ?? new Date()).toISOString();
  const next: VerbeteFrontmatter = {
    ...frontmatter,
    status: 'revisado',
    updated_at: iso,
    revisao: {
      ...(frontmatter.revisao ?? {}),
      revisado_por: input.revisadoPor || 'Arthur',
      revisado_em: iso,
    },
  };
  const { body } = extractFrontmatterAndBody(markdown);
  const fmYaml = yaml.stringify(next, { lineWidth: 0 });
  return { markdown: `---\n${fmYaml}---\n\n${body.replace(/^\n+/, '')}`, frontmatter: next };
}
