import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * Embeddings locais (Fase 4): modelo aberto multilíngue via ONNX
 * (@xenova/transformers, Xenova/multilingual-e5-small, 384 dims) rodando
 * no próprio runner. Vetores persistidos em taxonomia/.embeddings-local.json.
 * Sem API de embeddings, sem pgvector, sem chave, custo zero.
 * Se o modelo não baixar, degrada com log claro e o roteamento cai para
 * similaridade lexical + trava anti-duplicação (nunca publica duplicata
 * de conceito conhecido).
 */

export const LOCAL_EMBEDDING_MODEL = process.env.LOCAL_EMBEDDING_MODEL || 'Xenova/multilingual-e5-small';
export const LOCAL_EMBEDDING_DIMS = 384;

interface LocalVectorEntry {
  slug: string;
  title: string;
  domain: string;
  subdomain: string;
  filePath: string;
  contentHash: string;
  vector: number[];
  updatedAt: string;
}

interface LocalVectorsFile {
  version: number;
  model: string;
  dims: number;
  verbetes: Record<string, LocalVectorEntry>;
}

let extractorPromise: Promise<any> | null = null;
let extractorFailed = false;

export async function getLocalExtractor(): Promise<any | null> {
  if (extractorFailed) return null;
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const transformers: any = await import('@xenova/transformers');
      if (process.env.TRANSFORMERS_CACHE_DIR) {
        transformers.env.cacheDir = process.env.TRANSFORMERS_CACHE_DIR;
      }
      return transformers.pipeline('feature-extraction', LOCAL_EMBEDDING_MODEL, { quantized: true });
    })().catch((err: any) => {
      extractorFailed = true;
      console.warn(`⚠️ [Embeddings Locais]: Modelo ${LOCAL_EMBEDDING_MODEL} indisponível (${err.message}). Roteamento seguirá com similaridade lexical + trava anti-duplicação.`);
      return null;
    });
  }
  return extractorPromise;
}

/** Gera embedding local; retorna null se o modelo estiver indisponível. */
export async function embedLocal(text: string, kind: 'query' | 'passage' = 'query'): Promise<number[] | null> {
  const extractor = await getLocalExtractor();
  if (!extractor) return null;
  try {
    const output = await extractor(`${kind}: ${text.slice(0, 4000)}`, { pooling: 'mean', normalize: true });
    return Array.from(output.data as Float32Array);
  } catch (err: any) {
    console.warn(`⚠️ [Embeddings Locais]: Falha na inferência (${err.message}).`);
    return null;
  }
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) dot += a[i] * b[i];
  return dot;
}

export class LocalVectorStore {
  private filePath: string;
  private data: LocalVectorsFile;

  constructor(filePath: string = path.resolve('taxonomia/.embeddings-local.json')) {
    this.filePath = filePath;
    this.data = this.load();
  }

  private load(): LocalVectorsFile {
    if (fs.existsSync(this.filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'));
        if (parsed && typeof parsed.verbetes === 'object') return parsed;
      } catch (err: any) {
        console.warn(`[Embeddings Locais]: Erro ao ler ${this.filePath}: ${err.message}. Reinicializando.`);
      }
    }
    return { version: 1, model: LOCAL_EMBEDDING_MODEL, dims: LOCAL_EMBEDDING_DIMS, verbetes: {} };
  }

  save(): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.data), 'utf-8');
  }

  static hash(content: string): string {
    return crypto.createHash('sha256').update(content.trim()).digest('hex');
  }

  get(slug: string): LocalVectorEntry | undefined {
    return this.data.verbetes[slug];
  }

  upsert(entry: Omit<LocalVectorEntry, 'updatedAt'>): void {
    this.data.verbetes[entry.slug] = { ...entry, updatedAt: new Date().toISOString() };
    this.save();
  }

  entries(): LocalVectorEntry[] {
    return Object.values(this.data.verbetes);
  }

  bestMatch(vector: number[]): { entry: LocalVectorEntry; similarity: number } | null {
    let best: { entry: LocalVectorEntry; similarity: number } | null = null;
    for (const entry of this.entries()) {
      if (entry.vector.length !== vector.length) continue;
      const similarity = cosineSimilarity(vector, entry.vector);
      if (!best || similarity > best.similarity) best = { entry, similarity };
    }
    return best;
  }
}
