/**
 * Testes da redação com editor (23/12/2026): pauta, afirmações
 * ancoradas, verificação (trecho/DOI/título), teto de PRs, domínio
 * rodízio de domínios, schema novo+legado e abertura de PR (mock). Offline.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert';
import { loadPauta, selectNextPautaItem, pendenciasDaPauta, dominiosElegiveis, DOMINIOS, PautaItem } from './utils/pauta.js';
import { podeAbrirPrDeVerbete, contarPrsDeVerbeteAbertos } from './utils/github-pr.js';
import { validateVerbete } from './schema.js';
import { assertProntoParaPr, applyRedacaoMetadata, marcarRevisado } from './utils/publicacao.js';
import {
  ingerirFontesDaPauta,
  lerFontesDoStaging,
  isFonteInvalida,
  FonteIngerida,
} from './stages/stage1-ingestion.js';
import { parseAfirmacoes, Afirmacao } from './stages/stage1b-afirmacoes.js';
import {
  trechoExisteNaFonte,
  conferirDoiCrossref,
  verificarVerbete,
} from './stages/stage3-auditor.js';
import { abrirPrDoVerbete } from './stages/stage5-git.js';
import { VerificationLoopController } from './plugins/verification-loop.js';
import { isDeferredError } from './utils/resiliencia.js';

const TEXTO_FONTE =
  "Hick's Law describes how decision time increases with the number and complexity of choices. " +
  'The time it takes to make a decision increases logarithmically with the number of options. ' +
  'Breaking complex tasks into smaller steps reduces the number of choices at each step. ' +
  'Avoid overwhelming users by highlighting recommended options and using progressive disclosure. ' +
  'Hick and Hyman measured reaction time against information transmitted in bits per choice.';

function itemPronto(overrides: Partial<PautaItem> = {}): PautaItem {
  return {
    conceito: "Hick's Law",
    slug: 'hicks-law',
    pergunta: 'Quantas opções posso mostrar de uma vez antes de a escolha ficar lenta?',
    fonte_primaria: {
      titulo: 'On the rate of gain of information',
      url: 'https://doi.org/10.1080/17470215208416600',
      doi: '10.1080/17470215208416600',
    },
    fonte_secundaria: { titulo: "Hick's Law — Laws of UX", url: 'https://lawsofux.com/hicks-law/' },
    dominio: '01-psicologia-cognitiva',
    subdominio: 'teoria-da-informacao-e-decisao',
    nota_curador: 'Na prática, eu corto o menu antes de discutir estética: opção demais vira abandono.',
    status: 'pronta',
    ...overrides,
  };
}

function fontesFake(): FonteIngerida[] {
  return [
    {
      tipo: 'primaria',
      titulo: 'On the rate of gain of information',
      url: 'https://doi.org/10.1080/17470215208416600',
      doi: '10.1080/17470215208416600',
      acessadoEm: '2026-12-23',
      texto: TEXTO_FONTE,
      hash: 'hash-teste',
    },
    {
      tipo: 'secundaria',
      titulo: "Hick's Law — Laws of UX",
      url: 'https://lawsofux.com/hicks-law/',
      acessadoEm: '2026-12-23',
      texto: TEXTO_FONTE,
      hash: 'hash-teste',
    },
  ];
}

function afirmacoesFake(): Afirmacao[] {
  return [
    {
      id: 'A1',
      texto: 'O tempo de decisão aumenta com o número e a complexidade das escolhas.',
      trecho: 'decision time increases with the number and complexity of choices',
      fonte: 'primaria',
    },
    {
      id: 'A2',
      texto: 'O aumento do tempo de decisão é logarítmico em relação às opções.',
      trecho: 'The time it takes to make a decision increases logarithmically with the number of options',
      fonte: 'secundaria',
    },
    {
      id: 'A3',
      texto: 'Dividir tarefas complexas em passos menores reduz escolhas por passo.',
      trecho: 'Breaking complex tasks into smaller steps reduces the number of choices at each step',
      fonte: 'secundaria',
    },
  ];
}

function rascunhoFake(titulo = "Hick's Law"): string {
  return `---
title: "${titulo}"
summary: "O tempo de decisão cresce com o número de opções; menos opções por passo, escolha mais rápida."
tags: ["usabilidade", "decisao"]
aliases: ["Lei de Hick"]
academic_anchors: ["Hick (1952) - On the rate of gain of information"]
forca_evidencia: "experimental"
forca_evidencia_nota: "Experimentos de tempo de reação sustentam a relação; não sustenta um número mágico de itens."
cross_references: ["[[MillersLaw]]"]
---

## Em essência

O tempo de decisão aumenta com o número e a complexidade das escolhas [A1], de forma logarítmica [A2].

## Quando usar, quando não usar

**Use quando**
- Há muitas opções competindo no mesmo passo [A1].

**Evite quando**
- A escolha é simples e familiar [A2].

## Exemplo: certo × errado

Certo: menu enxuto com opção recomendada em destaque. Errado: parede de opções equivalentes.

## Força da evidência

Experimental para tempo de reação [A1]; não sustenta limite fixo de itens.

## Confusões comuns

- Miller's Law: limite de memória, não tempo de escolha.

## Fontes

- Fonte primária — sustenta [A1]. Fonte secundária — sustenta [A2], [A3].

## Nota do curador

{{NOTA_CURADOR}}
`;
}

async function main() {
  // --- Pauta real: 10 da prova de formato, nenhum pronto sem nota ---
  const pauta = loadPauta();
  assert.ok(pauta, 'pauta.json existe');
  assert.strictEqual(pauta!.itens.length, 10, '10 itens da prova de formato');
  assert.ok(pauta!.itens.every((i) => i.nota_curador === null), 'nota_curador null em todos (texto de Arthur)');
  assert.ok(pauta!.itens.every((i) => i.status === 'aguardando-nota'), 'todos aguardando-nota');
  const selReal = selectNextPautaItem(pauta!);
  assert.strictEqual(selReal.item, null, 'sem nota, seleção não entrega item (não publica)');
  assert.ok(selReal.rejeitados.length >= 10, 'rejeições registradas com motivo');
  const cognitive = pauta!.itens.find((i) => i.conceito === 'Cognitive Load')!;
  assert.strictEqual(cognitive.fonte_primaria, null, 'Cognitive Load sem URL inventada');
  assert.ok(
    pauta!.itens.every((i) => ![i.fonte_primaria?.url, i.fonte_secundaria?.url].some((u) => u?.includes('example.com'))),
    'nenhuma URL de fixture na pauta'
  );
  console.log('✅ Pauta: 10 itens, sem nota não seleciona, sem URL inventada');

  // --- Pauta pronta × pendências ---
  assert.deepStrictEqual(pendenciasDaPauta(itemPronto()), [], 'item completo sem pendências');
  assert.ok(pendenciasDaPauta(itemPronto({ nota_curador: null })).some((p) => p.includes('nota_curador')), 'sem nota = pendência');
  assert.ok(pendenciasDaPauta(itemPronto({ pergunta: null })).some((p) => p.includes('pergunta')), 'sem pergunta = pendência');
  assert.ok(
    pendenciasDaPauta(itemPronto({ fonte_primaria: null, fonte_secundaria: null })).some((p) => p.includes('nenhuma fonte')),
    'sem fonte = pendência'
  );
  const sel = selectNextPautaItem({ versao: 1, itens: [itemPronto({ status: 'aguardando-nota' }), itemPronto()] });
  assert.strictEqual(sel.item?.conceito, "Hick's Law", 'seleção entrega o item pronta (lote 1)');
  console.log('✅ Pauta pronta: pergunta + fontes + nota obrigatórios');

  // --- Rodízio de domínios (Arthur, 27/12/2026) ---
  const tokens = itemPronto({ dominio: '04-design-systems', conceito: 'Design Tokens', slug: 'design-tokens' });
  assert.deepStrictEqual(pendenciasDaPauta(tokens), [], 'domínio 04 descongelado: sem pendência');
  assert.strictEqual(selectNextPautaItem({ versao: 1, itens: [tokens] }).item?.conceito, 'Design Tokens', 'sem histórico, qualquer domínio entra');
  // 01 já servido no ciclo: outro 01 pronta espera; 02 pronta entra
  const servido01 = itemPronto({ status: 'publicada', pr_aberto_em: '2026-12-27' });
  const outro01 = itemPronto({ conceito: "Miller's Law", slug: 'millers-law' });
  const pronto02 = itemPronto({ dominio: '02-ux-interaction-design', conceito: 'Affordance', slug: 'affordance' });
  const pautaRodizio = { versao: 1, itens: [servido01, outro01, pronto02] };
  assert.ok(!dominiosElegiveis(pautaRodizio).includes('01-psicologia-cognitiva'), '01 servido sai dos elegíveis');
  assert.strictEqual(dominiosElegiveis(pautaRodizio).length, 6, 'seis domínios aguardando no ciclo');
  assert.strictEqual(selectNextPautaItem(pautaRodizio).item?.conceito, 'Affordance', 'rodízio pula o domínio repetido');
  const selSoRepetido = selectNextPautaItem({ versao: 1, itens: [servido01, outro01] });
  assert.strictEqual(selSoRepetido.item, null, 'só domínio repetido pronto = nada hoje');
  assert.ok(selSoRepetido.rejeitados.some((r) => r.motivos.some((m) => m.includes('rodízio'))), 'motivo do rodízio registrado');
  // ciclo completo (7 domínios servidos) zera: 01 volta a ser elegível
  const cicloCompleto = DOMINIOS.map((d, i) =>
    itemPronto({ dominio: d, conceito: `C${i}`, slug: `c${i}`, status: 'publicada', pr_aberto_em: `2026-12-${20 + i}` })
  );
  assert.strictEqual(dominiosElegiveis({ versao: 1, itens: cicloCompleto }).length, 7, 'ciclo fechado zera o rodízio');
  assert.strictEqual(
    selectNextPautaItem({ versao: 1, itens: [...cicloCompleto, outro01] }).item?.conceito,
    "Miller's Law",
    'após o ciclo, domínio repete'
  );
  console.log('✅ Rodízio: domínio diferente por dia, repete só após os sete');

  // --- Backlog de expansão (pauta de Arthur, 27/12/2026) ---
  const backlog = JSON.parse(fs.readFileSync('taxonomia/backlog.json', 'utf-8'));
  assert.strictEqual(backlog.itens.length, 160, 'backlog com 160 conceitos (Pautas 01+02)');
  assert.strictEqual(backlog.itens.filter((i: any) => i.origem === 'pauta-01').length, 80, '80 da pauta-01');
  assert.strictEqual(backlog.itens.filter((i: any) => i.origem === 'pauta-02').length, 80, '80 da pauta-02');
  assert.ok(
    backlog.itens.every((i: any) => i.nota_curador === null && i.pergunta === null && !i.fonte_primaria && !i.fonte_secundaria),
    'backlog sem pergunta/fonte/nota inventadas'
  );
  assert.strictEqual(backlog.itens.filter((i: any) => i.status === 'existente-legado').length, 3, '3 colisões legadas marcadas');
  assert.strictEqual(backlog.itens.filter((i: any) => i.subdominio === 'Research').length, 20, 'Research com 20 (10+10), contando como 05');
  console.log('✅ Backlog: 160 itens (Pautas 01+02), nada inventado, legado marcado');

  // --- Ingestão guarda fonte; vazia/fora do tema encerra sem LLM ---
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'grimoar-redacao-'));
  const taxonomyDir = path.join(tmp, 'taxonomia');
  const ingestao = await ingerirFontesDaPauta(itemPronto(), {
    taxonomyDir,
    scrapeFn: async () => ({ sanitizedContent: TEXTO_FONTE, title: 'Hick' }),
    now: new Date('2026-12-23T12:00:00Z'),
  });
  assert.ok(fs.existsSync(ingestao.fontePath), 'fonte.md guardado no staging');
  const fonteMd = fs.readFileSync(ingestao.fontePath, 'utf-8');
  assert.ok(fonteMd.includes('https://lawsofux.com/hicks-law/'), 'URL guardada');
  assert.ok(fonteMd.includes('Acessado em: 2026-12-23'), 'data pelo código');
  const relidas = lerFontesDoStaging(itemPronto(), { taxonomyDir });
  assert.strictEqual(relidas.length, 2, 'staging relê as 2 fontes sem web');
  assert.strictEqual(relidas[0].texto, TEXTO_FONTE, 'texto relido idêntico');
  await assert.rejects(
    ingerirFontesDaPauta(itemPronto(), { taxonomyDir, scrapeFn: async () => ({ sanitizedContent: 'curto', title: '' }) }),
    (err: any) => isFonteInvalida(err),
    'página vazia encerra (FonteInvalida, sem LLM)'
  );
  await assert.rejects(
    ingerirFontesDaPauta(itemPronto(), {
      taxonomyDir,
      scrapeFn: async () => ({ sanitizedContent: 'Receita de bolo de cenoura com cobertura de chocolate. '.repeat(20), title: 'Bolo' }),
    }),
    (err: any) => isFonteInvalida(err),
    'página fora do tema encerra (FonteInvalida, sem LLM)'
  );
  console.log('✅ Ingestão: staging com URL/data/hash; vazia/fora do tema sem LLM');

  // --- Afirmações: parse e validações ---
  const afirmacoes = parseAfirmacoes(JSON.stringify({ afirmacoes: afirmacoesFake() }), fontesFake());
  assert.strictEqual(afirmacoes.length, 3);
  assert.throws(
    () => parseAfirmacoes(JSON.stringify({ afirmacoes: [{ id: 'A1', texto: 'x'.repeat(20), trecho: 'curto', fonte: 'primaria' }] }), fontesFake()),
    /schema/,
    'trecho curto demais reprova no schema'
  );
  console.log('✅ Afirmações ancoradas: schema e fonte existente');

  // --- Trecho existe na fonte (busca normalizada) ---
  assert.strictEqual(trechoExisteNaFonte('DECISION TIME increases, with the number and complexity of choices!', TEXTO_FONTE), true, 'caixa/pontuação normalizadas conferem');
  assert.strictEqual(trechoExisteNaFonte('decision time increases with the number and complexity of choices', TEXTO_FONTE), true);
  assert.strictEqual(trechoExisteNaFonte('tempo de decisão aumenta com as escolhas', TEXTO_FONTE), false, 'paráfrase não confere');
  console.log('✅ Trecho conferido por código (normalizado, sem paráfrase)');

  // --- DOI no Crossref (mock) ---
  const crossrefOk = (async () => ({
    ok: true,
    status: 200,
    json: async () => ({ message: { title: ['On the rate of gain of information'] } }),
  })) as any;
  const doiOk = await conferirDoiCrossref('10.1080/17470215208416600', { fetchFn: crossrefOk, tituloEsperado: 'On the rate of gain of information' });
  assert.strictEqual(doiOk.status, 'confere');
  const crossref404 = (async () => ({ ok: false, status: 404, json: async () => ({}) })) as any;
  assert.strictEqual((await conferirDoiCrossref('10.0000/inexistente', { fetchFn: crossref404 })).status, 'inexistente');
  const crossrefRede = (async () => { throw new Error('fetch failed'); }) as any;
  await assert.rejects(
    conferirDoiCrossref('10.1080/17470215208416600', { fetchFn: crossrefRede }),
    (err: any) => isDeferredError(err),
    'falha de rede no Crossref ADIA, não reprova'
  );
  console.log('✅ DOI Crossref: confere/inexistente/rede-adiada');

  // --- Verificação completa: aprova, título divergente reprova ---
  const llmAprova = async () => JSON.stringify({ status: 'APPROVED', sem_apoio: [], critique: 'ok' });
  const relatorio = await verificarVerbete(
    { item: itemPronto(), fontes: fontesFake(), afirmacoes: afirmacoesFake(), rascunhoMarkdown: rascunhoFake() },
    { llmFn: llmAprova, fetchFn: crossrefOk }
  );
  assert.strictEqual(relatorio.aprovado, true, `verificação aprova (${relatorio.problemas.join('; ')})`);
  assert.strictEqual(relatorio.afirmacoesConferidas, '3/3');
  const relatorioTitulo = await verificarVerbete(
    { item: itemPronto(), fontes: fontesFake(), afirmacoes: afirmacoesFake(), rascunhoMarkdown: rascunhoFake('Material Design') },
    { llmFn: llmAprova, fetchFn: crossrefOk }
  );
  assert.strictEqual(relatorioTitulo.aprovado, false, 'título divergente da pauta reprova');
  assert.ok(relatorioTitulo.problemas.some((p) => p.includes('diverge')), 'motivo registra divergência');
  const llmSemApoio = async () => JSON.stringify({ status: 'REJECTED', sem_apoio: ['fato inventado'], critique: 'sem apoio' });
  const relatorioSemApoio = await verificarVerbete(
    { item: itemPronto(), fontes: fontesFake(), afirmacoes: afirmacoesFake(), rascunhoMarkdown: rascunhoFake() },
    { llmFn: llmSemApoio, fetchFn: crossrefOk }
  );
  assert.strictEqual(relatorioSemApoio.aprovado, false, '2º LLM apontando fato sem apoio reprova');
  console.log('✅ Verificação: trecho + DOI + título + 2º LLM, só aprova/reprova');

  // --- Schema novo + legado; nota obrigatória para revisado/PR ---
  const template = fs.readFileSync('taxonomia/template-verbete.md', 'utf-8');
  assert.strictEqual(validateVerbete(template).isValid, true, 'template novo válido');
  const legado = `---
title: "Affordance"
slug: "affordance"
id: "affordance-02"
domain: "02-ux-interaction-design"
subdomain: "02-affordances-e-signifiers"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-05T15:00:00Z"
updated_at: "2026-11-05T15:00:00Z"
summary: "Propriedade relacional entre artefato e ator."
tags: ["usabilidade"]
aliases: []
academic_anchors: ["Gibson (1979)"]
audit:
  status: "APPROVED"
  auditor: "llm-auditor-v1"
  academic_anchor_added: []
sources: []
cross_references: []
---

# 1. Definição Canônica
Texto.
# 2. Fundamentação Teórica e Cognitiva
Texto.
# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)
Texto.
# 4. Métricas e Impacto em Produto
Texto.
# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes
Texto.
`;
  assert.strictEqual(validateVerbete(legado).isValid, true, 'legado continua válido');

  const stamped = applyRedacaoMetadata(rascunhoFake(), {
    summary: 'Resumo editorial do rascunho para o teste de carimbo.',
    tags: ['usabilidade'],
    aliases: [],
    academic_anchors: ['Hick (1952)'],
    forca_evidencia: 'experimental',
    forca_evidencia_nota: 'Experimentos de tempo de reação sustentam a relação.',
    cross_references: [],
    distinction_criteria: [],
    typed_relations: [],
    sources: [],
    version: '1.0.0',
  } as any, {
    item: itemPronto(),
    acessadoEmPorUrl: { 'https://doi.org/10.1080/17470215208416600': '2026-12-23', 'https://lawsofux.com/hicks-law/': '2026-12-23' },
    afirmacoesConferidas: '3/3',
    now: new Date('2026-12-23T15:00:00Z'),
  });
  // frontmatter base pode vir incompleto do rascunho; o código completa
  const validado = validateVerbete(stamped.markdown);
  assert.strictEqual(validado.isValid, true, `verbete carimbado válido (${validado.errors.join('; ')})`);
  assert.strictEqual(validado.frontmatter!.status, 'rascunho');
  assert.ok(stamped.markdown.includes('Na prática, eu corto o menu'), 'nota da pauta inserida pelo código');
  assert.ok(!stamped.markdown.includes('{{NOTA_CURADOR}}'), 'placeholder substituído');
  assert.ok(!stamped.markdown.includes('audit:'), 'bloco audit removido do verbete novo');
  assertProntoParaPr(validado.frontmatter!, itemPronto());
  assert.throws(
    () => assertProntoParaPr({ ...validado.frontmatter!, nota_curador: null }, itemPronto()),
    /nota_curador/,
    'sem nota, PR não abre'
  );
  assert.throws(
    () => applyRedacaoMetadata(rascunhoFake(), validado.frontmatter!, {
      item: itemPronto({ nota_curador: null }),
      acessadoEmPorUrl: {},
      afirmacoesConferidas: '3/3',
    }),
    /nota_curador/,
    'sem nota na pauta, nem carimba'
  );
  const revisado = marcarRevisado(stamped.markdown, validado.frontmatter!, { now: new Date('2026-12-24T10:00:00Z') });
  assert.strictEqual(revisado.frontmatter.status, 'revisado');
  assert.strictEqual(revisado.frontmatter.revisao?.revisado_por, 'Arthur');
  assert.strictEqual(validateVerbete(revisado.markdown).isValid, true, 'revisado válido com nota+revisão');
  console.log('✅ Schema novo+legado; nota obrigatória; metadados pelo código');

  // --- Teto de PRs (mock) ---
  const prs = (n: number) =>
    (async () => ({
      ok: true,
      status: 200,
      json: async () => Array.from({ length: n }, (_, i) => ({ head: { ref: `verbete/conceito-${i}` } })),
    })) as any;
  assert.strictEqual((await contarPrsDeVerbeteAbertos({ token: 't', fetchFn: prs(2) })).abertos, 2);
  assert.strictEqual((await podeAbrirPrDeVerbete({ token: 't', fetchFn: prs(2) })).podeAbrir, true, '2/3 pode abrir');
  assert.strictEqual((await podeAbrirPrDeVerbete({ token: 't', fetchFn: prs(3) })).podeAbrir, false, '3/3 teto atingido');
  const semToken = await podeAbrirPrDeVerbete({ token: '', fetchFn: prs(0) });
  // token vazio cai para env; garante comportamento com env limpo
  if (!process.env.GITHUB_TOKEN && !process.env.GH_TOKEN) {
    assert.strictEqual(semToken.podeAbrir, false, 'sem token não confirma e não abre (seguro)');
    assert.strictEqual(semToken.abertos, null);
  }
  const apiFora = (async () => { throw new Error('rede fora'); }) as any;
  assert.strictEqual((await podeAbrirPrDeVerbete({ token: 't', fetchFn: apiFora })).podeAbrir, false, 'API fora: não abre');
  console.log('✅ Teto de 3 PRs: confirmado abre, teto/sem-confirmação adia');

  // --- Loop completo com fakes + PR mock ---
  const controller = new VerificationLoopController({
    maxAttempts: 3,
    deps: {
      extrair: async () => afirmacoesFake(),
      redigir: async () => rascunhoFake(),
      llmVerificador: llmAprova,
      fetchFn: crossrefOk,
      now: () => new Date('2026-12-23T15:00:00Z'),
    },
  });
  const resultado = await controller.runLoop({ item: itemPronto(), fontes: fontesFake() });
  assert.strictEqual(resultado.success, true);
  assert.strictEqual(resultado.frontmatter.status, 'rascunho', 'loop entrega rascunho para PR, não publicado');
  assert.ok(resultado.relatorioMarkdown.includes('3/3'), 'relatório de verificação gerado');

  const pautaTmp = path.join(tmp, 'pauta.json');
  fs.writeFileSync(pautaTmp, JSON.stringify({ versao: 1, itens: [itemPronto()] }, null, 2));
  const comandos: string[] = [];
  const execFake = async (_file: string, args: string[]) => {
    comandos.push(args.join(' '));
    if (args[0] === 'rev-parse' && args[1] === '--abbrev-ref') return { stdout: 'main\n', stderr: '' };
    if (args[0] === 'rev-parse') return { stdout: 'abc123\n', stderr: '' };
    return { stdout: '', stderr: '' };
  };
  const pr = await abrirPrDoVerbete(
    {
      item: itemPronto(),
      frontmatter: resultado.frontmatter,
      markdown: resultado.finalMarkdown,
      afirmacoesJson: '{"afirmacoes":[]}\n',
      relatorioMarkdown: resultado.relatorioMarkdown,
    },
    { execFn: execFake, dryRun: true, taxonomyDir, pautaPath: pautaTmp }
  );
  assert.strictEqual(pr.branch, 'verbete/hicks-law');
  assert.ok(comandos.some((c) => c.startsWith('checkout -B verbete/hicks-law')), 'branch verbete/<slug> criada');
  assert.ok(!comandos.some((c) => c.includes('push') && c.includes('main')), 'nenhum push para main');
  assert.strictEqual(JSON.parse(fs.readFileSync(pautaTmp, 'utf-8')).itens[0].status, 'em-pr', 'pauta marcada em-pr na branch');
  console.log('✅ Loop + PR: rascunho, branch verbete/<slug>, pauta em-pr, main intacto');

  console.log('\nTodos os testes da redação passaram.');
}

main().catch((err) => {
  console.error('❌ Teste da redação falhou:', err);
  process.exit(1);
});
