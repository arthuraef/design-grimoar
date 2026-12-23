import { validateVerbete, ValidationResult } from '../schema.js';

/**
 * ETAPA 4 — Hard gate determinístico (Zod).
 *
 * Valida frontmatter + seções (formato redação ou legado) antes de
 * qualquer PR. Sem banco vetorial aqui: embeddings foram rebaixados a
 * ferramenta opcional (plano §4) e duplicata se resolve com trava por
 * conceito + revisão de Arthur no PR.
 */
export function validarVerbete(markdownContent: string): ValidationResult {
  return validateVerbete(markdownContent);
}

/** Compat: nome antigo da etapa (indexação pgvector removida). */
export async function validateAndIndexVerbete(
  markdownContent: string
): Promise<ValidationResult & { indexed: boolean }> {
  return { ...validateVerbete(markdownContent), indexed: false };
}
