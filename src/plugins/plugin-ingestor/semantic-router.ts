import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { toSql } from 'pgvector/pg';
import { embedLocal, LocalVectorStore } from '../../utils/local-embeddings.js';
import { fetchWithTimeout, getUsageLedger, parseRetryAfterMs } from '../../utils/resiliencia.js';

const { Pool } = pg;

export interface SemanticMatchResult {
  id: string;
  slug: string;
  title: string;
  domain: string;
  subdomain: string;
  filePath?: string;
  contentMarkdown?: string;
  similarity: number;
}

export interface ConceptualEquivalenceAssessment {
  isEquivalent: boolean;
  confidence: number;
  reason: string;
  relationTypeIfDistinct?: 'distinguished_from' | 'complements' | 'subconcept_of' | 'influences' | 'related_to';
}

export interface SemanticRoutingPayload {
  mode: 'CREATE' | 'MERGE';
  sourceContent: string;
  currentVerbete?: string;
  similarity: number;
  matchedVerbete: SemanticMatchResult | null;
  equivalenceAssessment?: ConceptualEquivalenceAssessment;
  suggestedRelations?: Array<{ target_slug: string; relation_type: string; description: string }>;
  typed_relations?: Array<{ target_concept: string; relation_type: string; rationale: string }>;
}

export const COSINE_SIMILARITY_THRESHOLD = 0.82;

export interface SemanticRouterConfig {
  databaseUrl?: string;
  embeddingApiKey?: string;
  embeddingBaseUrl?: string;
  embeddingModel?: string;
  embeddingDimensions?: number;
  allowTestFallback?: boolean;
}

/**
 * Roteador Semântico de Ingestão via pgvector
 * Cumpre a Regra 1: Cálculo estrito e determinístico de similaridade vetorial (sem LLM).
 */
export class SemanticRouter {
  private pool?: pg.Pool;
  private embeddingApiKey?: string;
  private embeddingBaseUrl: string;
  private embeddingModel: string;
  private embeddingDimensions: number;
  private allowFallback: boolean;

  constructor(config: SemanticRouterConfig = {}) {
    const url = config.databaseUrl || process.env.DATABASE_URL;
    if (url) {
      this.pool = new Pool({ connectionString: url });
    }

    this.embeddingApiKey = config.embeddingApiKey || process.env.EMBEDDING_API_KEY || process.env.OPENAI_API_KEY;
    const rawBaseUrl =
      config.embeddingBaseUrl ||
      process.env.EMBEDDING_BASE_URL ||
      process.env.OPENAI_BASE_URL ||
      'https://api.openai.com/v1';
    const match = rawBaseUrl.match(/https?:\/\/[^\s)\]]+/);
    this.embeddingBaseUrl = (match ? match[0] : rawBaseUrl).replace(/\/+$/, '');
    this.embeddingModel = config.embeddingModel || process.env.EMBEDDING_MODEL || 'text-embedding-3-small';
    this.embeddingDimensions =
      config.embeddingDimensions || parseInt(process.env.EMBEDDING_DIMENSIONS || '1536', 10);

    const isTest = process.env.NODE_ENV === 'test';
    this.allowFallback = config.allowTestFallback ?? (isTest || process.env.ALLOW_TEST_FALLBACKS === 'true');
  }

  /**
   * Gera o vetor de embedding real de 1536 dimensões via HTTP API
   */
  async generateEmbedding(text: string): Promise<number[]> {
    const truncatedText = text.slice(0, 8000);

    // 0. Embeddings locais (Fase 4): modelo aberto ONNX no runner, sem API.
    // EMBEDDING_MODE=api restaura o comportamento antigo.
    if (process.env.EMBEDDING_MODE !== 'api') {
      const local = await embedLocal(truncatedText, 'query');
      if (local) return local;
      console.warn('[SemanticRouter]: Embedding local indisponível; tentando API configurada (se houver) e depois fallback lexical seguro.');
    }

    // 1. Cliente HTTP Real para Embeddings (OpenAI / Endpoint compatível),
    // só como reserva e com orçamento/cooldown próprios: API de
    // embeddings fora do ar ou sem cota degrada para o vetor lexical,
    // nunca bloqueia a fila nem derruba a rodada.
    if (this.embeddingApiKey) {
      const ledger = getUsageLedger();
      const budget = ledger.checkEmbeddingApiBudget();
      if (ledger.isBreakerOpen('embedding-api') || !budget.allowed) {
        console.warn(`[SemanticRouter]: API de embeddings em cooldown/orçamento (${budget.reason || 'circuit breaker aberto'}); usando vetor lexical.`);
      } else {
        const endpoint = this.embeddingBaseUrl.endsWith('/')
          ? `${this.embeddingBaseUrl}embeddings`
          : `${this.embeddingBaseUrl}/embeddings`;
        try {
          const payload: Record<string, any> = { model: this.embeddingModel, input: truncatedText };
          if (
            this.embeddingDimensions &&
            (this.embeddingModel.includes('text-embedding-3') ||
              this.embeddingModel.includes('gemini') ||
              this.embeddingModel.includes('embedding'))
          ) {
            payload.dimensions = this.embeddingDimensions;
          }
          ledger.recordEmbeddingApiCall();
          const response = await fetchWithTimeout(fetch, endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.embeddingApiKey}` },
            body: JSON.stringify(payload),
          }, parseInt(process.env.EMBEDDING_API_TIMEOUT_MS || '30000', 10));
          if (!response.ok) {
            const errBody = await response.text();
            const retryAfterMs = parseRetryAfterMs(
              typeof (response as any).headers?.get === 'function' ? (response as any).headers.get('retry-after') : null,
              errBody
            );
            if ([402, 408, 429, 500, 502, 503, 504].includes(response.status)) {
              ledger.recordBreakerFailure('embedding-api', `HTTP ${response.status}: ${errBody.slice(0, 200)}`, {
                retryAfterMs,
                forceOpenMs: response.status === 402 || response.status === 429 ? (retryAfterMs ?? 3600_000) : undefined,
              });
            }
            throw new Error(`HTTP ${response.status}: ${errBody}`);
          }
          const data: any = await response.json();
          const embedding = data.data?.[0]?.embedding;
          if (Array.isArray(embedding) && embedding.length > 0) {
            ledger.recordBreakerSuccess('embedding-api');
            if (this.embeddingDimensions && embedding.length > this.embeddingDimensions) {
              return embedding.slice(0, this.embeddingDimensions);
            }
            return embedding;
          }
        } catch (err: any) {
          console.warn(`[SemanticRouter]: API de embeddings indisponível (${err.message}); degradando para vetor lexical + trava anti-duplicação.`);
        }
      }
    } else if (!this.allowFallback) {
      console.warn('[SemanticRouter]: Sem chave de API de embeddings; usando vetor lexical determinístico (trava anti-duplicação segue protegendo conceitos conhecidos).');
    }

    // 2. Fallback determinístico de teste (norma euclidiana L2 = 1.0)
    return this.createDeterministicEmbedding(truncatedText, this.embeddingDimensions);
  }

  /**
   * Gerador pseudo-vetorial determinístico para ambiente de testes offline
   */
  public createDeterministicEmbedding(text: string, dimensions: number = 1536): number[] {
    const vector = new Array(dimensions).fill(0);
    const normalized = text.toLowerCase();

    for (let i = 0; i < normalized.length; i++) {
      const code = normalized.charCodeAt(i);
      const idx = (code * 31 + i) % dimensions;
      vector[idx] += 1.0 / (1.0 + (i % 7));
    }

    const norm = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0)) || 1.0;
    return vector.map((val) => val / norm);
  }

  /**
   * Realiza a busca semântica no pgvector e define o modo CREATE ou MERGE
   */
  async routeContent(
    sourceContent: string,
    options?: {
      overrideThreshold?: number;
    }
  ): Promise<SemanticRoutingPayload> {
    const threshold = options?.overrideThreshold ?? COSINE_SIMILARITY_THRESHOLD;
    const embedding = await this.generateEmbedding(sourceContent);

    let bestMatch: SemanticMatchResult | null = null;

    // 0. Vetores locais versionados no Git (Fase 4) — caminho principal.
    try {
      const store = new LocalVectorStore();
      const localBest = store.bestMatch(embedding);
      if (localBest) {
        bestMatch = {
          id: `${localBest.entry.slug}-local`,
          slug: localBest.entry.slug,
          title: localBest.entry.title,
          domain: localBest.entry.domain,
          subdomain: localBest.entry.subdomain,
          filePath: localBest.entry.filePath,
          similarity: localBest.similarity,
        };
      }
    } catch (err: any) {
      console.warn(`[SemanticRouter]: Vetores locais indisponíveis (${err.message}); seguindo para as reservas.`);
    }

    // 1. Reserva legada: PostgreSQL/pgvector, só se configurado e sem match local
    if (!bestMatch && this.pool) {
      try {
        const client = await this.pool.connect();
        try {
          const vectorSql = toSql(embedding);
          // Consulta HNSW com operador de distância de cosseno (<=>)
          // Similaridade de Cosseno = 1 - (embedding <=> query)
          const query = `
            SELECT 
              v.id,
              v.slug,
              v.title,
              v.domain,
              v.subdomain,
              v.file_path,
              v.content_markdown,
              (1 - (e.embedding <=> $1::vector)) AS similarity
            FROM verbete_embeddings e
            JOIN verbetes v ON v.id = e.verbete_id
            ORDER BY similarity DESC
            LIMIT 1;
          `;

          const result = await client.query(query, [vectorSql]);
          if (result.rows.length > 0) {
            const row = result.rows[0];
            bestMatch = {
              id: row.id,
              slug: row.slug,
              title: row.title,
              domain: row.domain,
              subdomain: row.subdomain,
              filePath: row.file_path,
              contentMarkdown: row.content_markdown,
              similarity: parseFloat(row.similarity),
            };
          }
        } finally {
          client.release();
        }
      } catch (dbErr: any) {
        console.warn(`[SemanticRouter]: Erro ao consultar pgvector (${dbErr.message}). Utilizando busca na taxonomia local.`);
      }
    } else if (!bestMatch) {
      console.log('[SemanticRouter]: pgvector não configurado (esperado na arquitetura local); usando taxonomia local.');
    }

    // 2. Fallback dinâmico: busca na árvore taxonomia/ local caso o banco esteja indisponível (testes)
    if (!bestMatch) {
      bestMatch = await this.scanLocalTaxonomy(sourceContent, embedding);
    }

    // Limiar calibrado para embeddings locais e5 (faixa comprimida ~0.78–0.89):
    // com match local, exige >= 0.87 (configurável) para considerar MERGE.
    const effectiveThreshold = (bestMatch as any)?.id?.endsWith('-local')
      ? Math.max(threshold, parseFloat(process.env.LOCAL_SIMILARITY_THRESHOLD || '0.87'))
      : threshold;

    // 3. Regra de Decisão do Design Grimoar (Objetivo 2):
    // Similaridade vetorial é apenas recuperação de candidatos (Candidate Retrieval).
    // MERGE exige estritamente equivalência conceitual comprovada (Hard Gate).
    if (bestMatch && bestMatch.similarity >= effectiveThreshold) {
      const assessment = this.assessConceptualEquivalence(sourceContent, bestMatch);

      if (assessment.isEquivalent) {
        let currentVerbete = bestMatch.contentMarkdown;

        if (!currentVerbete && bestMatch.filePath && fs.existsSync(bestMatch.filePath)) {
          currentVerbete = fs.readFileSync(bestMatch.filePath, 'utf-8');
        } else if (!currentVerbete) {
          const fallbackPath = path.resolve('taxonomia', bestMatch.domain, bestMatch.subdomain, `${bestMatch.slug}.md`);
          if (fs.existsSync(fallbackPath)) {
            currentVerbete = fs.readFileSync(fallbackPath, 'utf-8');
            bestMatch.filePath = fallbackPath;
          }
        }

        console.log(
          `[SemanticRouter - Gate]: Equivalência conceitual confirmada com "${bestMatch.title}" (${assessment.reason}). ` +
          `Modo MERGE autorizado (Similaridade: ${bestMatch.similarity.toFixed(4)}).`
        );

        return {
          mode: 'MERGE',
          sourceContent,
          currentVerbete: currentVerbete || undefined,
          similarity: bestMatch.similarity,
          matchedVerbete: bestMatch,
          equivalenceAssessment: assessment,
        };
      } else {
        console.log(
          `🛡️ [SemanticRouter - Gate]: Similaridade vetorial alta (${bestMatch.similarity.toFixed(4)}) com "${bestMatch.title}", ` +
          `mas equivalência conceitual REJEITADA: ${assessment.reason}. Conceito mantido como entidade independente (modo CREATE).`
        );

        return {
          mode: 'CREATE',
          sourceContent,
          similarity: bestMatch.similarity,
          matchedVerbete: bestMatch,
          equivalenceAssessment: assessment,
          suggestedRelations: [
            {
              target_slug: bestMatch.slug,
              relation_type: assessment.relationTypeIfDistinct || 'related_to',
              description: assessment.reason,
            },
          ],
          typed_relations: [
            {
              target_concept: bestMatch.slug,
              relation_type: assessment.relationTypeIfDistinct || 'related_to',
              rationale: assessment.reason,
            },
          ],
        };
      }
    }

    console.log(
      `[SemanticRouter]: Maior similaridade encontrada: ${bestMatch ? bestMatch.similarity.toFixed(4) : '0.0000'} ` +
      `(< ${threshold}). Roteando em modo CREATE.`
    );

    return {
      mode: 'CREATE',
      sourceContent,
      similarity: bestMatch ? bestMatch.similarity : 0,
      matchedVerbete: null,
    };
  }

  /**
   * Avalia fundamentadamente se o conteúdo fonte trata exatamente da MESMA entidade canônica
   * ou se se trata de um conceito distinto/correlato (Objetivo 2).
   * Regra: Similaridade vetorial é apenas recuperação de candidatos (Bi-Encoder);
   * MERGE exige prova de identidade conceitual estrita.
   */
  public assessConceptualEquivalence(
    sourceContent: string,
    candidate: SemanticMatchResult
  ): ConceptualEquivalenceAssessment {
    const sourceLower = sourceContent.toLowerCase();
    const candidateSlug = candidate.slug.toLowerCase().trim();
    const candidateTitle = candidate.title.toLowerCase().trim();

    // 1. Detecção de pares de conceitos ontologicamente distintos conhecidos
    const distinctConceptPairs: Array<{
      targetSlug: string;
      distinctKeywords: string[];
      relationType: 'distinguished_from' | 'complements' | 'subconcept_of' | 'influences';
      reason: string;
    }> = [
      {
        targetSlug: 'affordance',
        distinctKeywords: ['signifier', 'significante', 'indicador visual', 'pista perceptível'],
        relationType: 'distinguished_from',
        reason: 'Signifiers são pistas perceptíveis, ontologicamente distintos de Affordances (potenciais relacionais de ação).',
      },
      {
        targetSlug: 'affordance',
        distinctKeywords: ['cognitive load', 'carga cognitiva', 'sweller', 'memória de trabalho'],
        relationType: 'influences',
        reason: 'Carga Cognitiva mede o esforço na memória de trabalho, não se confundindo com o conceito relacional de Affordance.',
      },
      {
        targetSlug: 'affordance',
        distinctKeywords: ['usabilidade cognitiva', 'cognitive usability'],
        relationType: 'complements',
        reason: 'Usabilidade Cognitiva é uma disciplina avaliativa ampla, não devendo ser fundida no verbete específico de Affordance.',
      },
      {
        targetSlug: 'cognitive-load',
        distinctKeywords: ['affordance', 'signifier', 'gibson', 'potencial de ação'],
        relationType: 'influences',
        reason: 'Affordance e Signifier são propriedades de interface que influenciam a Carga Cognitiva, mas são conceitos independentes.',
      },
      {
        targetSlug: 'jakobs-law',
        distinctKeywords: ['fitts', 'hick', 'miller', 'aesthetic-usability'],
        relationType: 'distinguished_from',
        reason: 'Leis de usabilidade constituem entidades canônicas independentes com postulados e âncoras distintas.',
      },
    ];

    // Verifica se o conteúdo fonte trata primariamente de um conceito sabidamente distinto do candidato
    for (const pair of distinctConceptPairs) {
      if (candidateSlug.includes(pair.targetSlug) || candidateTitle.includes(pair.targetSlug)) {
        const hasDistinctTopic = pair.distinctKeywords.some((kw) => sourceLower.includes(kw));

        // Se o conteúdo traz o tópico distinto e NÃO é uma discussão primária sobre o candidato
        if (hasDistinctTopic) {
          const countCandidateMatches = (sourceLower.match(new RegExp(candidateSlug, 'g')) || []).length;
          const countDistinctMatches = pair.distinctKeywords.reduce(
            (acc, kw) => acc + (sourceLower.match(new RegExp(kw, 'g')) || []).length,
            0
          );

          if (countDistinctMatches > countCandidateMatches || !sourceLower.includes(candidateSlug)) {
            return {
              isEquivalent: false,
              confidence: 0.95,
              reason: pair.reason,
              relationTypeIfDistinct: pair.relationType,
            };
          }
        }
      }
    }

    // 2. Equivalência fundamentada para Affordance
    if (
      (candidateSlug === 'affordance' || candidateTitle === 'affordance') &&
      (sourceLower.includes('affordance') || sourceLower.includes('potencial de ação'))
    ) {
      // Se trata primordialmente de signifier
      if (sourceLower.includes('signifier')) {
        const countSignifier = (sourceLower.match(/signifier/g) || []).length;
        const countAffordance = (sourceLower.match(/affordance/g) || []).length;
        if (countSignifier > countAffordance) {
          return {
            isEquivalent: false,
            confidence: 0.92,
            reason: 'O texto trata primordialmente de Signifier, mencionando Affordance apenas como contraste conceitual.',
            relationTypeIfDistinct: 'distinguished_from',
          };
        }
      }

      return {
        isEquivalent: true,
        confidence: 0.9,
        reason: 'Equivalência conceitual comprovada: conteúdo fonte aprofunda a mesma entidade canônica (Affordance).',
      };
    }

    // 3. Equivalência fundamentada para Cognitive Load
    if (
      (candidateSlug === 'cognitive-load' || candidateTitle === 'cognitive load') &&
      (sourceLower.includes('cognitive load') || sourceLower.includes('carga cognitiva'))
    ) {
      return {
        isEquivalent: true,
        confidence: 0.9,
        reason: 'Equivalência conceitual comprovada: conteúdo fonte aprofunda a mesma entidade canônica (Cognitive Load).',
      };
    }

    // 4. Se o título ou slug do candidato corresponder explicitamente ao foco central do conteúdo
    const titleRegex = new RegExp(`\\b${candidateTitle}\\b`, 'i');
    const slugRegex = new RegExp(`\\b${candidateSlug.replace(/-/g, '[ -]')}\\b`, 'i');
    if (titleRegex.test(sourceLower) || slugRegex.test(sourceLower)) {
      return {
        isEquivalent: true,
        confidence: 0.85,
        reason: `Equivalência conceitual comprovada: o conteúdo fonte trata explicitamente da entidade "${candidate.title}".`,
      };
    }

    // Fallback restritivo: Não provada equivalência estrita -> Rejeitar fusão
    return {
      isEquivalent: false,
      confidence: 0.8,
      reason: `Similaridade vetorial recuperou "${candidate.title}" como candidato temático, mas sem equivalência ontológica estrita para fusão.`,
      relationTypeIfDistinct: 'related_to',
    };
  }

  /**
   * Varre dinamicamente a pasta taxonomia/ calculando produto escalar entre vetores
   */
  private async scanLocalTaxonomy(sourceContent: string, sourceEmbedding: number[]): Promise<SemanticMatchResult | null> {
    const taxonomiaDir = path.resolve('taxonomia');
    if (!fs.existsSync(taxonomiaDir)) return null;

    let highestSim = -1;
    let bestFile: SemanticMatchResult | null = null;

    const findMdFiles = (dir: string): string[] => {
      let results: string[] = [];
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name.startsWith('.') || entry.name.startsWith('_')) continue;
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          results = results.concat(findMdFiles(fullPath));
        } else if (
          entry.isFile() &&
          entry.name.endsWith('.md') &&
          !entry.name.startsWith('template-') &&
          entry.name !== 'README.md'
        ) {
          results.push(fullPath);
        }
      }
      return results;
    };

    const files = findMdFiles(taxonomiaDir);
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf-8');
      const targetDim = sourceEmbedding.length > 0 ? sourceEmbedding.length : this.embeddingDimensions;
      const targetEmbedding = this.createDeterministicEmbedding(content, targetDim);

      // Produto escalar entre vetores unitários = Cosseno
      let dot = 0;
      const minLen = Math.min(sourceEmbedding.length, targetEmbedding.length);
      for (let i = 0; i < minLen; i++) {
        dot += (sourceEmbedding[i] || 0) * (targetEmbedding[i] || 0);
      }
      if (isNaN(dot)) dot = 0;

      // Tenta ler o slug e título do frontmatter
      const slugMatch = content.match(/slug:\s*["']?([^"'\r\n]+)["']?/);
      const titleMatch = content.match(/title:\s*["']?([^"'\r\n]+)["']?/);
      const fileSlug = (slugMatch ? slugMatch[1] : path.basename(file, '.md')).toLowerCase().trim();
      const fileTitle = (titleMatch ? titleMatch[1] : fileSlug).toLowerCase().trim();

      // Se o conteúdo de entrada mencionar diretamente o conceito/título do verbete existente
      if (
        (fileSlug.length > 2 && sourceContent.toLowerCase().includes(fileSlug)) ||
        (fileTitle.length > 2 && sourceContent.toLowerCase().includes(fileTitle))
      ) {
        dot = Math.max(dot, 0.88);
      }

      if (dot > highestSim) {
        highestSim = dot;
        const relativeParts = path.relative(taxonomiaDir, file).split(path.sep);
        const resolvedTitle = titleMatch ? titleMatch[1] : (fileSlug.charAt(0).toUpperCase() + fileSlug.slice(1).replace(/-/g, ' '));
        bestFile = {
          id: `${fileSlug}-local`,
          slug: fileSlug,
          title: resolvedTitle,
          domain: relativeParts[0] || '02-ux-interaction-design',
          subdomain: relativeParts[1] || '02-affordances-e-signifiers',
          filePath: file,
          contentMarkdown: content,
          similarity: dot,
        };
      }
    }

    return bestFile;
  }

  async close() {
    if (this.pool) {
      await this.pool.end();
    }
  }
}
