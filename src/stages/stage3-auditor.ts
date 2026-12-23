import { PautaItem } from '../utils/pauta.js';
import { FonteIngerida } from './stage1-ingestion.js';
import { Afirmacao } from './stage1b-afirmacoes.js';
import { LlmFn, lerPrompt, llmDoPapel, parseJsonDoLlm } from './llm.js';
import { DeferredError, fetchWithTimeout } from '../utils/resiliencia.js';
import { normalizeConcept } from '../utils/concept-lock.js';
import { titleMatchesCandidate, PLACEHOLDER_NOTA_CURADOR } from '../utils/publicacao.js';
import { extractFrontmatterAndBody } from '../schema.js';
import * as yaml from 'yaml';

/**
 * ETAPA 3 — Verificação (antes "auditoria acadêmica").
 *
 * Quem confere é o CÓDIGO, não a opinião de um LLM:
 * 1. cada trecho de afirmação existe literalmente na fonte guardada
 *    (busca normalizada: sem acento/caixa/pontuação/espaço duplo);
 * 2. DOI da pauta confere no Crossref (API pública sem chave, com
 *    timeout e orçamento; falha de rede ADIA a rodada — nunca reprova
 *    o verbete por problema de infraestrutura);
 * 3. título do rascunho = conceito da pauta;
 * 4. Nota do curador continua placeholder (nota é de Arthur).
 * O 2º LLM só aponta afirmação/fato sem apoio na lista ancorada.
 * Aprova ou reprova — nunca reescreve.
 */

export interface ResultadoTrecho {
  id: string;
  fonte: 'primaria' | 'secundaria';
  conferido: boolean;
}

export interface ResultadoDoi {
  doi: string;
  status: 'confere' | 'inexistente' | 'titulo-divergente';
  tituloCrossref?: string;
}

export interface RelatorioVerificacao {
  aprovado: boolean;
  problemas: string[];
  trechos: ResultadoTrecho[];
  afirmacoesConferidas: string; // "n/total"
  dois: ResultadoDoi[];
  semApoioLlm: string[];
  verificadoEm: string;
}

/** Normalização para busca de trecho: acento/caixa/pontuação fora. */
export function normalizarParaBusca(texto: string): string {
  return ` ${normalizeConcept(texto)} `;
}

export function trechoExisteNaFonte(trecho: string, textoFonte: string): boolean {
  const trechoNorm = normalizeConcept(trecho);
  if (trechoNorm.length < 20) return false;
  return normalizarParaBusca(textoFonte).includes(` ${trechoNorm} `) ||
    normalizeConcept(textoFonte).includes(trechoNorm);
}

export function conferirTrechos(
  afirmacoes: Afirmacao[],
  fontes: FonteIngerida[]
): { resultados: ResultadoTrecho[]; problemas: string[] } {
  const porTipo = new Map(fontes.map((f) => [f.tipo, f]));
  const resultados: ResultadoTrecho[] = [];
  const problemas: string[] = [];
  for (const a of afirmacoes) {
    const fonte = porTipo.get(a.fonte);
    const conferido = fonte ? trechoExisteNaFonte(a.trecho, fonte.texto) : false;
    resultados.push({ id: a.id, fonte: a.fonte, conferido });
    if (!conferido) {
      problemas.push(
        `Afirmação ${a.id}: trecho de apoio não encontrado na fonte ${a.fonte} guardada no staging (paráfrase ou trecho inventado): "${a.trecho.slice(0, 120)}..."`
      );
    }
  }
  return { resultados, problemas };
}

/**
 * DOI no Crossref: API pública, sem chave. Orçamento interno: no
 * máximo `maxDois` consultas por rodada (pauta tem ≤2 fontes), ritmo
 * mínimo entre chamadas e timeout duro. Rede fora/429/5xx =
 * DeferredError (adia, sem quarentena); 404 = DOI inexistente
 * (reprova — dado da pauta errado, Arthur corrige).
 */
export async function conferirDoiCrossref(
  doi: string,
  options: { fetchFn?: typeof fetch; timeoutMs?: number; tituloEsperado?: string } = {}
): Promise<ResultadoDoi> {
  const fetchFn = options.fetchFn ?? fetch;
  const limpo = doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim();
  let response: Response;
  try {
    response = await fetchWithTimeout(
      fetchFn,
      `https://api.crossref.org/works/${encodeURIComponent(limpo)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          // Crossref pede identificação no User-Agent (polite pool).
          'User-Agent': 'DesignGrimoarCurator/2.0 (https://github.com/arthuraef/design-grimoar)',
        },
      },
      options.timeoutMs ?? 10000
    );
  } catch (err: any) {
    throw new DeferredError(
      `[Crossref] rede indisponível conferindo DOI ${limpo} (${err.message}); verificação adiada, verbete não reprovado por infraestrutura.`,
      'global'
    );
  }
  if (response.status === 404) {
    return { doi: limpo, status: 'inexistente' };
  }
  if (response.status === 429 || response.status >= 500) {
    throw new DeferredError(
      `[Crossref] HTTP ${response.status} conferindo DOI ${limpo}; verificação adiada sem reprovar o verbete.`,
      'global'
    );
  }
  if (!response.ok) {
    throw new DeferredError(
      `[Crossref] HTTP ${response.status} conferindo DOI ${limpo}; verificação adiada.`,
      'global'
    );
  }
  const data: any = await response.json().catch(() => null);
  const tituloCrossref: string | undefined = data?.message?.title?.[0];
  if (options.tituloEsperado && tituloCrossref) {
    const esperado = normalizeConcept(options.tituloEsperado);
    const obtido = normalizeConcept(tituloCrossref);
    // Título da pauta pode trazer autor/ano; exige sobreposição forte.
    const palavras = esperado.split(' ').filter((w) => w.length >= 4);
    const batem = palavras.filter((w) => obtido.includes(w)).length;
    if (palavras.length > 0 && batem / palavras.length < 0.5) {
      return { doi: limpo, status: 'titulo-divergente', tituloCrossref };
    }
  }
  return { doi: limpo, status: 'confere', tituloCrossref };
}

export interface VerificacaoInput {
  item: PautaItem;
  fontes: FonteIngerida[];
  afirmacoes: Afirmacao[];
  rascunhoMarkdown: string;
}

export async function verificarVerbete(
  input: VerificacaoInput,
  options: {
    llmFn?: LlmFn;
    fetchFn?: typeof fetch;
    now?: Date;
    /** false em testes do verificador de código isolado. */
    usarLlm?: boolean;
    maxDois?: number;
  } = {}
): Promise<RelatorioVerificacao> {
  const now = options.now ?? new Date();
  const problemas: string[] = [];

  // 1. Trechos existem na fonte guardada?
  const { resultados, problemas: problemasTrecho } = conferirTrechos(input.afirmacoes, input.fontes);
  problemas.push(...problemasTrecho);
  const conferidas = resultados.filter((r) => r.conferido).length;

  // 2. Título = pauta? Nota do curador intacta?
  const { rawFrontmatter, body } = extractFrontmatterAndBody(input.rascunhoMarkdown);
  let titulo = '';
  try {
    titulo = rawFrontmatter ? String((yaml.parse(rawFrontmatter) as any)?.title ?? '') : '';
  } catch {
    problemas.push('Frontmatter do rascunho não é YAML válido.');
  }
  if (titulo && !titleMatchesCandidate(titulo, input.item.conceito)) {
    problemas.push(`Título gerado "${titulo}" diverge do conceito da pauta "${input.item.conceito}".`);
  }
  if (!body.includes(PLACEHOLDER_NOTA_CURADOR)) {
    problemas.push(
      'Seção "Nota do curador" sem o placeholder {{NOTA_CURADOR}}: a nota é texto de Arthur inserido pelo código, nunca escrita pelo LLM.'
    );
  }

  // 3. DOIs da pauta no Crossref (orçamento: ≤ maxDois por rodada).
  const dois: ResultadoDoi[] = [];
  const fontesComDoi = input.fontes.filter((f) => f.doi).slice(0, options.maxDois ?? 2);
  for (const fonte of fontesComDoi) {
    const resultado = await conferirDoiCrossref(fonte.doi!, {
      fetchFn: options.fetchFn,
      tituloEsperado: fonte.titulo,
    });
    dois.push(resultado);
    if (resultado.status === 'inexistente') {
      problemas.push(`DOI ${resultado.doi} (fonte ${fonte.tipo}) não existe no Crossref — corrigir a pauta.`);
    } else if (resultado.status === 'titulo-divergente') {
      problemas.push(
        `DOI ${resultado.doi} resolve para "${resultado.tituloCrossref}", divergente do título da pauta "${fonte.titulo}" — corrigir a pauta.`
      );
    }
  }

  // 4. 2º LLM: só aponta fato sem apoio na lista ancorada.
  let semApoioLlm: string[] = [];
  if (options.usarLlm !== false) {
    const llm = options.llmFn ?? llmDoPapel('ACADEMIC_AUDITOR', { temperature: 0.1, json: true });
    const systemPrompt = lerPrompt('prompts/step3-verificador.md');
    const userMessage = [
      `[CONCEITO]: ${input.item.conceito}`,
      `[PERGUNTA]: ${input.item.pergunta ?? ''}`,
      `[AFIRMACOES]:\n${input.afirmacoes.map((a) => `- [${a.id}] (fonte ${a.fonte}) ${a.texto}`).join('\n')}`,
      `[RASCUNHO]:\n${input.rascunhoMarkdown}`,
    ].join('\n\n');
    const raw = await llm(systemPrompt, userMessage);
    const parsed = parseJsonDoLlm(raw, 'Verificador');
    semApoioLlm = Array.isArray(parsed.sem_apoio) ? parsed.sem_apoio.map(String) : [];
    if (parsed.status !== 'APPROVED' || semApoioLlm.length > 0) {
      for (const trecho of semApoioLlm) {
        problemas.push(`Fato sem apoio nas afirmações (2º LLM): "${trecho.slice(0, 200)}"`);
      }
      if (semApoioLlm.length === 0 && parsed.critique) {
        problemas.push(`Reprovado pelo verificador (2º LLM): ${String(parsed.critique).slice(0, 300)}`);
      }
    }
  }

  return {
    aprovado: problemas.length === 0,
    problemas,
    trechos: resultados,
    afirmacoesConferidas: `${conferidas}/${input.afirmacoes.length}`,
    dois,
    semApoioLlm,
    verificadoEm: now.toISOString(),
  };
}

export function renderRelatorioVerificacao(
  item: PautaItem,
  relatorio: RelatorioVerificacao
): string {
  const linhas = [
    `# Relatório de verificação — ${item.conceito}`,
    '',
    `- Pergunta da pauta: ${item.pergunta ?? ''}`,
    `- Verificado em: ${relatorio.verificadoEm} (código + 2º LLM; ninguém reescreveu o texto)`,
    `- Resultado: **${relatorio.aprovado ? 'APROVADO' : 'REPROVADO'}**`,
    `- Afirmações com trecho conferido na fonte: **${relatorio.afirmacoesConferidas}**`,
    '',
    '## Trechos conferidos contra a fonte guardada',
    '',
    ...relatorio.trechos.map(
      (t) => `- ${t.conferido ? '✅' : '❌'} ${t.id} (fonte ${t.fonte})`
    ),
    '',
    '## DOI no Crossref',
    '',
    ...(relatorio.dois.length
      ? relatorio.dois.map(
          (d) => `- ${d.status === 'confere' ? '✅' : '❌'} ${d.doi}: ${d.status}${d.tituloCrossref ? ` — "${d.tituloCrossref}"` : ''}`
        )
      : ['- Nenhuma fonte da pauta tem DOI.']),
    '',
    '## Fatos sem apoio apontados pelo 2º LLM',
    '',
    ...(relatorio.semApoioLlm.length
      ? relatorio.semApoioLlm.map((s) => `- "${s}"`)
      : ['- Nenhum.']),
    '',
    '## Problemas',
    '',
    ...(relatorio.problemas.length ? relatorio.problemas.map((p) => `- ${p}`) : ['- Nenhum.']),
    '',
  ];
  return linhas.join('\n');
}
