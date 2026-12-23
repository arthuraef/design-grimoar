import { VerbeteFrontmatter } from '../schema.js';

export interface IngestionPayload {
  sourceUrl?: string;
  sourceType: 'web' | 'manual';
  rawContent: string;
  metadata?: Record<string, any>;
}

export interface PipelineExecutionResult {
  success: boolean;
  stage: number;
  verbetePath?: string;
  frontmatter?: VerbeteFrontmatter;
  prUrl?: string;
  prNumero?: number;
  errors?: string[];
  /** Adiamento adaptativo: não é falha, item continua 'pronta'. */
  deferred?: boolean;
}
