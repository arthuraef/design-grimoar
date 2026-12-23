/**
 * Fonte única de contagem/deduplicação de verbetes publicados no site.
 * Mesma normalização de src/utils/concept-lock.ts (conceptKey) e mesmo
 * critério de publicação (canonical/audited + audit APPROVED) usados
 * pelo relatório de saúde — home, sidebar e saúde contam igual.
 */
export function conceptKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .join('')
    .replace(/ss(?=law|effect|rule)/g, 's');
}

export function isPublishedVerbete(v: any): boolean {
  const status = v.data?.status;
  return (status === 'canonical' || status === 'audited') && v.data?.audit?.status === 'APPROVED';
}

export function dedupePublished<T extends { data?: any; id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter(isPublishedVerbete).filter((v) => {
    const key = conceptKey(v.data?.title || v.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
