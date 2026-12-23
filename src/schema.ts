import { z } from 'zod';
import * as yaml from 'yaml';

/**
 * Domínios Oficiais da Taxonomia do Design Grimoar
 */
export const OfficialDomains = [
  '01-psicologia-cognitiva',
  '02-ux-interaction-design',
  '03-ui-visual-design',
  '04-design-systems',
  '05-product-design-strategy',
  '06-designops-engineering',
  '07-ia-e-design',
] as const;

export type OfficialDomain = (typeof OfficialDomains)[number];

/**
 * Status do ciclo de vida de um verbete
 */
export const VerbeteStatusEnum = z.preprocess((val) => {
  if (typeof val === 'string') {
    const lower = val.toLowerCase().trim();
    if (lower === 'stable') return 'canonical';
    return lower;
  }
  return val;
}, z.enum([
  // Legado (verbete antigo convive até ser reescrito):
  'draft',
  'in_review',
  'audited',
  'canonical',
  'deprecated',
  // Redação com editor (23/12/2026): só 'revisado' (merge de Arthur)
  // entra na home e nas contagens; 'rascunho' é o estado do PR.
  'rascunho',
  'revisado',
]));

/**
 * Status da Auditoria Acadêmica (Etapa 3)
 */
export const AuditStatusEnum = z.preprocess((val) => {
  if (typeof val === 'string') {
    return val.toUpperCase().trim();
  }
  return val;
}, z.enum([
  'PENDING',
  'APPROVED',
  'REJECTED',
]));

/**
 * Tipos de Relações Semânticas Tipadas entre Verbetes
 * Impede a fusão destrutiva de conceitos mantendo grafos ontológicos tipados.
 */
export const RelationTypeEnum = z.enum([
  'distinguished_from', // Distinção conceitual estrita (ex: Affordance != Signifier)
  'complements', // Conceito complementar em produto/interface
  'subconcept_of', // Especialização ontológica
  'influences', // Relação causal ou de impacto (ex: Cognitive Load influences Usability)
  'prerequisite_for', // Dependência conceitual prévia
  'related_to', // Relação associativa geral
]);

export type RelationType = z.infer<typeof RelationTypeEnum>;

export const TypedRelationSchema = z.preprocess((val: any) => {
  if (val && typeof val === 'object') {
    return {
      target_slug: val.target_slug || val.target_concept,
      relation_type: val.relation_type,
      description: val.description || val.rationale,
    };
  }
  return val;
}, z.object({
  target_slug: z.string().min(2, 'Slug de destino é obrigatório'),
  relation_type: RelationTypeEnum,
  description: z.string().min(5, 'Descrição da relação conceitual é obrigatória'),
}));

export type TypedRelation = z.infer<typeof TypedRelationSchema>;

/**
 * Metadados de Proveniência e Auditoria de Origem (Objetivo 3)
 */
export const ProvenanceSchema = z.object({
  source_url: z.string().optional(),
  extracted_at: z.string().optional().default(() => new Date().toISOString()),
  curator_version: z.string().default('2.0.0'),
  agent_pipeline: z.string().default('deepseek-cordis-v2'),
  origin_entity: z.string().optional(),
  previous_commit_hash: z.string().optional(),
});

export type Provenance = z.infer<typeof ProvenanceSchema>;

/**
 * Schema de Auditoria Acadêmica
 */
export const VerbeteAuditSchema = z.object({
  status: AuditStatusEnum.default('PENDING'),
  auditor: z.string().default('preenchido-pelo-codigo'),
  audited_at: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}T.*Z$/)).or(z.string().min(10).optional()),
  academic_anchor_added: z.array(z.string()).default([]),
  claims_audited: z
    .array(
      z.object({
        claim: z.string(),
        anchor: z.string(),
        verified: z.boolean(),
        justification: z.string(),
      })
    )
    .optional(),
  notes: z.string().optional(),
});

/**
 * Schema de Fonte Bibliográfica / Referência
 */
export const VerbeteSourceSchema = z.object({
  title: z.string().min(1, 'Título da fonte é obrigatório'),
  url: z.string().url().optional().or(z.literal('')),
  type: z.enum(['book', 'paper', 'article', 'spec', 'case_study', 'video', 'podcast', 'other']).default('article'),
  accessed_at: z.string().optional(),
});


/**
 * Força da evidência (formato de decisão, plano §3): o selo diz o que
 * sustenta o verbete — experimento, heurística de prática ou convenção.
 */
export const ForcaEvidenciaEnum = z.enum(['experimental', 'heuristica', 'convencao']);
export type ForcaEvidencia = z.infer<typeof ForcaEvidenciaEnum>;

/** Fonte da redação: ligada às afirmações, gravada pelo código. */
export const FonteRedacaoSchema = z.object({
  titulo: z.string().min(1, 'Título da fonte é obrigatório'),
  url: z.string().url('URL da fonte deve ser válida'),
  tipo: z.enum(['primaria', 'secundaria']),
  doi: z.string().min(5).optional(),
  acessado_em: z.string().min(10, 'acessado_em é gravado pelo código na ingestão'),
});
export type FonteRedacao = z.infer<typeof FonteRedacaoSchema>;

/** Revisão humana: gravada pelo código no merge, nunca pelo LLM. */
export const RevisaoSchema = z.object({
  rascunho_ia_em: z.string().min(10).optional(),
  revisado_por: z.string().min(1).optional(),
  revisado_em: z.string().min(10).optional(),
});

/** Verificação determinística + 2º LLM (substitui o bloco audit). */
export const VerificacaoSchema = z.object({
  afirmacoes_conferidas: z.string().regex(/^\d+\/\d+$/, 'Formato "conferidas/total", ex.: "12/12"'),
  verificado_em: z.string().min(10),
});

/**
 * Normalizador resiliente dos 7 domínios canônicos
 */
export const VerbeteDomainSchema = z.preprocess((val) => {
  if (typeof val === 'string') {
    const v = val.trim().toLowerCase();
    if (OfficialDomains.includes(v as any)) return v;
    const match = OfficialDomains.find(
      (d) => d === v || d.includes(v) || v.includes(d.replace(/^\d+-/, ''))
    );
    if (match) return match;
  }
  return val;
}, z.enum(OfficialDomains, {
  errorMap: () => ({
    message: `Domínio inválido. Deve ser um dos domínios oficiais: ${OfficialDomains.join(', ')}`,
  }),
}));

/**
 * Schema estrito de validação do YAML Frontmatter do Verbete
 */
export const VerbeteFrontmatterSchema = z.object({
  title: z.string().min(2, 'O título deve ter pelo menos 2 caracteres'),
  slug: z
    .string()
    .min(2)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug deve estar em formato kebab-case (ex: affordance, cognitive-load)'),
  id: z.string().min(2, 'ID canônico é obrigatório'),
  domain: VerbeteDomainSchema,
  subdomain: z.string().min(2, 'Subdomínio da taxonomia é obrigatório'),
  status: VerbeteStatusEnum.default('draft'),
  version: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/, 'Versão deve seguir o formato SemVer (ex: 1.0.0)')
    .default('1.0.0'),
  created_at: z.string().min(10, 'Data de criação é obrigatória').default(() => new Date().toISOString()),
  updated_at: z.string().min(10, 'Data de atualização é obrigatória').default(() => new Date().toISOString()),
  summary: z
    .string()
    .min(10, 'Resumo canônico deve ter pelo menos 10 caracteres')
    .max(500, 'Resumo canônico não deve exceder 500 caracteres'),
  tags: z.array(z.string()).min(1, 'Deve conter pelo menos 1 tag'),
  aliases: z.array(z.string()).default([]),
  academic_anchors: z
    .array(z.string())
    .min(1, 'Deve conter pelo menos 1 âncora acadêmica/teórica (Nielsen, Norman, Sweller, etc.)'),
  // Legado: verbete novo usa `verificacao`, não `audit`.
  audit: VerbeteAuditSchema.optional(),
  sources: z.array(VerbeteSourceSchema).default([]),
  cross_references: z
    .array(z.string().regex(/^\[\[.+\]\]$/, 'Referências cruzadas devem usar formato WikiLink: [[NomeDoVerbete]]'))
    .default([]),
  // Identidade Canônica Estrita e Relações Tipadas (Objetivos 2 e 3)
  canonical_id: z.string().optional(),
  original_term: z.string().optional(),
  definition_core: z.string().optional(),
  scope: z.string().optional(),
  distinction_criteria: z.preprocess((val) => {
    if (typeof val === 'string') return [val];
    return val;
  }, z.array(z.string()).default([])),
  typed_relations: z.array(TypedRelationSchema).default([]),
  provenance: ProvenanceSchema.optional(),
  // --- Redação com editor (23/12/2026) ---
  /** Pergunta que o verbete responde (vem da pauta). */
  pergunta: z.string().min(10).optional(),
  forca_evidencia: ForcaEvidenciaEnum.optional(),
  forca_evidencia_nota: z.string().min(5).optional(),
  /** Texto de Arthur. Obrigatória para sair de rascunho/PR pronto. */
  nota_curador: z.string().min(10).nullable().optional(),
  revisao: RevisaoSchema.optional(),
  fontes: z.array(FonteRedacaoSchema).optional(),
  verificacao: VerificacaoSchema.optional(),
}).superRefine((fm, ctx) => {
  const novoFormato = fm.status === 'rascunho' || fm.status === 'revisado' || fm.pergunta !== undefined;
  if (novoFormato) {
    if (!fm.pergunta) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['pergunta'], message: 'Verbete no formato novo exige pergunta (vem da pauta)' });
    if (!fm.forca_evidencia) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['forca_evidencia'], message: 'Verbete no formato novo exige forca_evidencia (experimental|heuristica|convencao)' });
    if (!fm.forca_evidencia_nota) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['forca_evidencia_nota'], message: 'forca_evidencia exige uma linha justificando (forca_evidencia_nota)' });
    if (!fm.fontes || fm.fontes.length === 0) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['fontes'], message: 'Verbete no formato novo exige fontes[] ligadas às afirmações' });
  }
  if (fm.status === 'revisado') {
    if (!fm.nota_curador?.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['nota_curador'], message: 'nota_curador é obrigatória para sair de rascunho (texto de Arthur, nunca do LLM)' });
    }
    if (!fm.revisao?.revisado_por || !fm.revisao?.revisado_em) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['revisao'], message: 'status revisado exige revisao.revisado_por e revisao.revisado_em (gravados pelo código no merge)' });
    }
  }
});

export type VerbeteFrontmatter = z.infer<typeof VerbeteFrontmatterSchema>;

/**
 * As 5 Seções Obrigatórias do formato legado (verbete antigo convive
 * até ser reescrito pela pauta; nenhum verbete novo nasce assim).
 */
export const MANDATORY_SECTIONS = [
  '# 1. Definição Canônica',
  '# 2. Fundamentação Teórica e Cognitiva',
  '# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)',
  '# 4. Métricas e Impacto em Produto',
  '# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes',
] as const;

/**
 * Formato de decisão da redação (plano §3): 7 seções sem número, nesta
 * ordem. "Métricas e impacto" é opcional e só entra com evidência
 * citada — ausência é o padrão. A Nota do curador vem da pauta
 * (Arthur), nunca do LLM.
 */
export const SECOES_REDACAO = [
  'Em essência',
  'Quando usar, quando não usar',
  'Exemplo: certo × errado',
  'Força da evidência',
  'Confusões comuns',
  'Fontes',
  'Nota do curador',
] as const;

export const SECAO_OPCIONAL_REDACAO = 'Métricas e impacto';

function normalizarTituloSecao(titulo: string): string {
  return titulo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Títulos de seção (## ou #) presentes no corpo, normalizados. */
export function secoesDoCorpo(body: string): string[] {
  const out: string[] = [];
  for (const match of body.matchAll(/^#{1,2}\s+(.+?)\s*$/gm)) {
    out.push(normalizarTituloSecao(match[1]));
  }
  return out;
}

/** true se o frontmatter cru indica o formato novo da redação. */
export function ehFormatoRedacao(parsedYaml: any): boolean {
  if (!parsedYaml || typeof parsedYaml !== 'object') return false;
  return (
    parsedYaml.status === 'rascunho' ||
    parsedYaml.status === 'revisado' ||
    parsedYaml.pergunta !== undefined ||
    parsedYaml.forca_evidencia !== undefined
  );
}

export interface ValidationResult {
  isValid: boolean;
  frontmatter?: VerbeteFrontmatter;
  missingSections: string[];
  errors: string[];
}

/**
 * Extrai Frontmatter e Corpo de um documento Markdown
 */
export function extractFrontmatterAndBody(markdown: string): {
  rawFrontmatter: string | null;
  body: string;
} {
  const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
  const match = markdown.match(frontmatterRegex);

  if (!match) {
    return { rawFrontmatter: null, body: markdown };
  }

  return {
    rawFrontmatter: match[1],
    body: match[2],
  };
}

/**
 * Validação Hard Gate do Verbete Completo (Frontmatter YAML + 5 Seções)
 */
export function validateVerbete(markdownContent: string): ValidationResult {
  const errors: string[] = [];
  const { rawFrontmatter, body } = extractFrontmatterAndBody(markdownContent);

  if (!rawFrontmatter) {
    return {
      isValid: false,
      missingSections: [],
      errors: ['Documento não contém bloco YAML Frontmatter delimitado por "---"'],
    };
  }

  // 1. Validar YAML parseable
  let parsedYaml: unknown;
  try {
    parsedYaml = yaml.parse(rawFrontmatter);
  } catch (err: any) {
    return {
      isValid: false,
      missingSections: [],
      errors: [`Erro de sintaxe no YAML Frontmatter: ${err.message}`],
    };
  }

  // 2. Validar Zod Frontmatter Schema
  const zodResult = VerbeteFrontmatterSchema.safeParse(parsedYaml);
  if (!zodResult.success) {
    for (const issue of zodResult.error.issues) {
      errors.push(`[Frontmatter.${issue.path.join('.')}] ${issue.message}`);
    }
  }

  // 3. Validar seções: formato novo (7 seções de decisão, sem número,
  // na ordem) ou legado (5 seções numeradas).
  const missingSections: string[] = [];
  if (ehFormatoRedacao(parsedYaml)) {
    const presentes = secoesDoCorpo(body);
    let ultimoIndice = -1;
    for (const secao of SECOES_REDACAO) {
      const indice = presentes.indexOf(normalizarTituloSecao(secao));
      if (indice === -1) {
        missingSections.push(secao);
        errors.push(`Seção obrigatória ausente (formato redação): "${secao}"`);
      } else if (indice < ultimoIndice) {
        errors.push(`Seção fora de ordem (formato redação): "${secao}" deve vir depois da anterior`);
      } else {
        ultimoIndice = indice;
      }
    }
  } else {
    for (const section of MANDATORY_SECTIONS) {
      const isPresent =
        body.includes(section) ||
        (section.startsWith('# 5.') && /^# 5\.\s+Referências Cruzadas/m.test(body)) ||
        (section.startsWith('# 3.') && /^# 3\.\s+Gramática de Aplicação Prática/m.test(body));

      if (!isPresent) {
        missingSections.push(section);
        errors.push(`Seção obrigatória ausente: "${section}"`);
      }
    }
  }

  return {
    isValid: errors.length === 0,
    frontmatter: zodResult.success ? zodResult.data : undefined,
    missingSections,
    errors,
  };
}

/**
 * Remove o subtítulo redundante "### Referências Cruzadas" logo após o título
 * da seção 5, que o sintetizador costuma gerar duplicando o cabeçalho.
 * Determinístico: aplicado pelo publisher antes de gravar o verbete.
 */
export function removerSubtituloDuplicadoSecao5(markdown: string): string {
  return markdown.replace(
    /(^# 5\.\s+Referências Cruzadas[^\n]*\n)\s*#{2,3}\s+Referências Cruzadas\s*\n/m,
    '$1\n'
  );
}
