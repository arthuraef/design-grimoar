import * as yaml from 'yaml';
import { conceptKey } from './concept-lock.js';
import { extractFrontmatterAndBody, VerbeteFrontmatter } from '../schema.js';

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
  claimsAudited?: VerbeteFrontmatter['audit']['claims_audited'];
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
