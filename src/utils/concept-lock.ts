import fs from 'node:fs';
import path from 'node:path';

/**
 * Trava anti-duplicação (Fase 2): conceito já publicado nunca reentra na fila.
 * Normaliza título/slug (acentos, apóstrofos, hífens, plural de slug tipo
 * fitts-law vs fittss-law) e confere contra todos os verbetes em taxonomia/.
 */

export function normalizeConcept(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Chave canônica: remove espaços e o "s" duplicado de slugs como fittss. */
export function conceptKey(value: string): string {
  return normalizeConcept(value)
    .split(' ')
    // singular/plural: "Mental Models" == "Mental Model", "Laws" == "Law"
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .join('')
    .replace(/ss(?=law|effect|rule)/g, 's');
}

export interface PublishedConcept {
  title: string;
  slug: string;
  domain: string;
  filePath: string;
}

export function listPublishedConcepts(taxonomyDir: string = 'taxonomia'): PublishedConcept[] {
  const root = path.resolve(taxonomyDir);
  if (!fs.existsSync(root)) return [];
  const out: PublishedConcept[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md' && entry.name !== 'RELATORIO-SAUDE.md' && !entry.name.startsWith('template-')) {
        const content = fs.readFileSync(full, 'utf-8');
        // Fonte única de contagem: só verbete publicado de verdade
        // (legado canonical/audited + audit APPROVED, ou redação
        // 'revisado' pós-merge, com title/domain no
        // frontmatter). Antes, RELATORIO-SAUDE.md e arquivos sem
        // frontmatter inflavam a contagem da saúde (23 vs 21 da home).
        const status = content.match(/^status:\s*["']?([^"'\n]+)["']?\s*$/m)?.[1]?.trim();
        const auditStatus = content.match(/^audit:\s*\n\s+status:\s*["']?([^"'\n]+)["']?/m)?.[1]?.trim();
        const publicadoLegado = (status === 'canonical' || status === 'audited') && auditStatus === 'APPROVED';
        const publicadoRedacao = status === 'revisado';
        if (!(publicadoLegado || publicadoRedacao)) continue;
        if (!/^title:/m.test(content) || !/^domain:/m.test(content)) continue;
        const title = content.match(/^title:\s*["']?([^"'\n]+)["']?\s*$/m)?.[1]?.trim() || path.basename(entry.name, '.md');
        const slug = content.match(/^slug:\s*["']?([^"'\n]+)["']?\s*$/m)?.[1]?.trim() || path.basename(entry.name, '.md');
        const domain = content.match(/^domain:\s*["']?([^"'\n]+)["']?\s*$/m)?.[1]?.trim() || path.relative(root, full).split(path.sep)[0];
        out.push({ title, slug, domain, filePath: full });
      }
    }
  };
  walk(root);
  return out;
}

export class ConceptLock {
  private keys: Map<string, PublishedConcept>;

  constructor(taxonomyDir: string = 'taxonomia') {
    this.keys = new Map();
    for (const concept of listPublishedConcepts(taxonomyDir)) {
      this.keys.set(conceptKey(concept.title), concept);
      this.keys.set(conceptKey(concept.slug), concept);
    }
  }

  /** Retorna o verbete já publicado se o conceito colidir; senão null. */
  findPublished(conceptName: string, expectedSlug?: string): PublishedConcept | null {
    return (
      this.keys.get(conceptKey(conceptName)) ||
      (expectedSlug ? this.keys.get(conceptKey(expectedSlug)) : undefined) ||
      null
    );
  }

  isPublished(conceptName: string, expectedSlug?: string): boolean {
    return this.findPublished(conceptName, expectedSlug) !== null;
  }

  get size(): number {
    return new Set([...this.keys.values()].map((c) => conceptKey(c.title))).size;
  }
}
