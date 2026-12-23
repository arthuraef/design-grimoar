import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const docs = defineCollection({
  loader: glob({
    pattern: [
      '**/*.md',
      '!**/template-*.md',
      '!**/README.md',
      '!**/_staging/**',
      '!**/_archive/**',
      '!**/_review/**',
      '!**/quarantine-*',
    ],
    base: './src/content/docs',
  }),
  schema: z.object({
    title: z.string(),
    slug: z.string().optional(),
    id: z.string().optional(),
    domain: z.string().optional(),
    subdomain: z.string().optional(),
    status: z.string().optional(),
    version: z.string().optional(),
    created_at: z.union([z.string(), z.date()]).optional(),
    updated_at: z.union([z.string(), z.date()]).optional(),
    summary: z.string().optional(),
    tags: z.array(z.string()).optional(),
    aliases: z.array(z.string()).optional(),
    academic_anchors: z.array(z.string()).optional(),
    sources: z.array(z.any()).optional(),
    cross_references: z.array(z.string()).optional(),
    // Novo formato (redação com editor, 23/12/2026). Todos opcionais:
    // verbete legado continua renderizando; só status "revisado" entra
    // em home/contagens/destaques.
    pergunta: z.string().optional(),
    forca_evidencia: z.enum(['experimental', 'heuristica', 'convencao']).optional(),
    forca_evidencia_nota: z.string().optional(),
    nota_curador: z.string().optional(),
    revisao: z.object({
      rascunho_ia_em: z.union([z.string(), z.date()]).optional(),
      revisado_por: z.string().optional(),
      revisado_em: z.union([z.string(), z.date()]).optional(),
    }).passthrough().optional(),
    fontes: z.array(z.object({
      titulo: z.string(),
      url: z.string(),
      tipo: z.enum(['primaria', 'secundaria']),
      doi: z.string().optional(),
      acessado_em: z.union([z.string(), z.date()]).optional(),
    }).passthrough()).optional(),
    verificacao: z.object({
      afirmacoes_conferidas: z.string().optional(),
      verificado_em: z.union([z.string(), z.date()]).optional(),
    }).passthrough().optional(),
  }).passthrough(),
});

export const collections = { docs };
