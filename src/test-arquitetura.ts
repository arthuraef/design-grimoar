/**
 * Testes offline da reestruturação (fases 1, 2, 4 e 5):
 * ingestão local com fixture real, fila por domínio, trava
 * anti-duplicação, cadeia LLM e vetores locais.
 */
import fs from 'node:fs';
import assert from 'node:assert';
import { extractArticleFromHtml, assessContentQuality, isPathAllowedByRobots } from './plugins/plugin-ingestor/local-scraper.js';
import { loadFila, selectNextCandidates, forceFilaDomain, publishedCountByDomain } from './utils/fila.js';
import { ConceptLock, conceptKey } from './utils/concept-lock.js';
import { buildProviderChain, callLlmChain } from './utils/llm-chain.js';
import { DeadLetterQueue, isTransientInfraError } from './utils/dead-letter-queue.js';
import os from 'node:os';
import path from 'node:path';
import { LocalVectorStore, cosineSimilarity } from './utils/local-embeddings.js';
import { generateHealthReport } from './utils/observability.js';
import { isFixtureUrl, titleMatchesCandidate, applyDeterministicMetadata, assertPublishable } from './utils/publicacao.js';
import { UsageLedger, adaptBatchPlan } from './utils/resiliencia.js';

async function main() {
  // Fase 1 — fixture real (lawsofux.com/peak-end-rule)
  const html = fs.readFileSync('src/fixtures/lawsofux-peak-end-rule.html', 'utf-8');
  const article = extractArticleFromHtml(html, 'https://lawsofux.com/peak-end-rule/');
  assert.ok(article.title.includes('Peak-End'), 'título extraído');
  assert.ok(article.markdown.includes('People judge an experience'), 'corpo extraído');
  assert.strictEqual(assessContentQuality(article.markdown).ok, true, 'qualidade aprovada');
  assert.strictEqual(assessContentQuality('curto').ok, false, 'curto demais rejeitado');
  assert.strictEqual(isPathAllowedByRobots('User-agent: *\nDisallow: /admin', '/peak-end-rule/'), true);
  assert.strictEqual(isPathAllowedByRobots('User-agent: *\nDisallow: /admin', '/admin/x'), false);
  console.log('✅ Fase 1: ingestão local + robots + qualidade');

  // Fase 2 — fila por domínio + trava
  const fila = loadFila();
  assert.ok(fila, 'fila.json existe');
  assert.strictEqual(fila!.dominios.length, 7, '7 domínios na fila');
  const lock = new ConceptLock();
  assert.strictEqual(lock.isPublished("Fitts's Law"), true, 'Fitts barrado');
  assert.strictEqual(lock.isPublished('Peak-End Rule'), true, 'Peak-End barrado');
  assert.strictEqual(conceptKey('fittss-law'), conceptKey("Fitts's Law"), 'slug duplicado normalizado');
  assert.strictEqual(lock.isPublished('Mental Models'), true, 'plural barrado (Mental Model já publicado)');
  const next = selectNextCandidates(fila!, 1, {});
  const counts = publishedCountByDomain();
  const minCount = Math.min(...fila!.dominios.map((d) => counts.get(d.dominio) ?? 0));
  assert.strictEqual(counts.get(next.dominioAtual!) ?? 0, minCount, 'equilíbrio: domínio menos populado primeiro');
  assert.ok(next.candidates[0].conceito.length > 0, 'próximo candidato existe (nome muda conforme a fila viva)');
  const lote = selectNextCandidates(fila!, 5, {});
  assert.ok(new Set(lote.candidates.map((c) => c.dominio)).size >= 3, 'rodízio equilibrado: lote espalha entre domínios');
  // Regressão 21/12: URL já processada sai da fila mesmo com título
  // divergente (Feedback & Haptics publicado como System Feedback em
  // loop travava os domínios vazios).
  const semProcessados = selectNextCandidates(fila!, 8, {
    isProcessedUrl: (url) => url.includes('apple.com/design/human-interface-guidelines/feedback'),
  });
  assert.ok(
    !semProcessados.candidates.some((c) => c.conceito === 'Feedback & Haptics'),
    'candidato com URL processada nunca é reselecionado'
  );
  const feedback = fila!.dominios
    .find((d) => d.dominio === '03-ui-visual-design')!
    .candidatos.find((c) => c.conceito === 'Feedback & Haptics')!;
  assert.strictEqual(feedback.status, 'concluido', 'Feedback & Haptics concluído na fila viva');
  const domain07 = fila!.dominios.find((d) => d.dominio === '07-ia-e-design');
  assert.strictEqual(domain07?.candidatos.length, 20, 'domínio 07 com 20 candidatos');
  // Regressão 23/12/2026: domínio do candidato da fila é a verdade.
  // Candidato do 03 publica no 03 mesmo se o LLM disser 02 (era assim
  // que User Interview/Usability Testing/AI caíam todos no 02).
  const llmMd = '---\ntitle: "Spatial Layout"\nslug: "spatial-layout"\ndomain: "02-ux-interaction-design"\nsubdomain: "spatial-computing"\n---\n\ncorpo';
  const forced = forceFilaDomain(
    llmMd,
    { domain: '02-ux-interaction-design', subdomain: 'spatial-computing' },
    { dominio: '03-ui-visual-design', subdominio: 'layout-e-grade' }
  );
  assert.strictEqual(forced.changed, true, 'divergência LLM×fila detectada');
  assert.strictEqual(forced.frontmatter.domain, '03-ui-visual-design', 'frontmatter forçado para o domínio da fila');
  assert.strictEqual(forced.frontmatter.subdomain, 'layout-e-grade', 'subdomínio forçado para o da fila');
  assert.ok(forced.markdown.includes('domain: "03-ui-visual-design"'), 'markdown reescrito com domínio da fila');
  assert.ok(forced.markdown.includes('subdomain: "layout-e-grade"'), 'markdown reescrito com subdomínio da fila');
  assert.ok(!forced.markdown.includes('02-ux-interaction-design'), 'domínio do LLM não sobra no arquivo');
  const noop = forceFilaDomain(llmMd, { domain: '02-ux-interaction-design', subdomain: 'spatial-computing' }, undefined);
  assert.strictEqual(noop.changed, false, 'sem candidato da fila, nada muda');
  console.log('✅ Fase 2/3: fila por domínio, trava, Domínio 07 e domínio forçado da fila');

  // Fase 4 — vetores locais versionados
  const store = new LocalVectorStore();
  assert.ok(store.entries().length >= 8, 'vetores locais indexados');
  const sample = store.entries()[0];
  assert.strictEqual(sample.vector.length, 384, '384 dimensões');
  assert.ok(Math.abs(cosineSimilarity(sample.vector, sample.vector) - 1) < 0.001, 'cosseno consigo mesmo ≈ 1');
  console.log('✅ Fase 4: embeddings locais persistidos');

  // Fase 5 — cadeia LLM só ativa reserva com chave presente + troca automática
  const chainNoKey = buildProviderChain('LEXICOGRAPHER', { apiKey: 'k1', baseUrl: 'https://exemplo.test/v1', model: 'm1' }, {} as any);
  assert.strictEqual(chainNoKey.length, 1, 'sem chave nova, só o principal');
  const chainGroq = buildProviderChain('LEXICOGRAPHER', { apiKey: 'k1', baseUrl: 'https://exemplo.test/v1', model: 'm1' }, { GROQ_API_KEY: 'gk' } as any);
  assert.strictEqual(chainGroq.length, 2, 'Groq entra só com chave presente');
  let calls = 0;
  const fakeFetch = (async (url: string) => {
    calls++;
    if (String(url).includes('exemplo.test')) {
      return { ok: false, status: 429, text: async () => 'quota exceeded' } as any;
    }
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'resposta da reserva' } }] }) } as any;
  }) as any;
  const answer = await callLlmChain('Lexicógrafo', chainGroq, [{ role: 'user', content: 'oi' }], 0.2, fakeFetch);
  assert.strictEqual(answer, 'resposta da reserva', 'troca automática para a reserva');
  assert.ok(calls >= 2, 'principal tentado antes da reserva');
  console.log('✅ Fase 5: cadeia LLM com troca automática');

  // Incidente 20-21/12/2026: Gemini 503 não derruba a rodada nem quarentena
  const chainGemini = buildProviderChain('LEXICOGRAPHER', { apiKey: 'k1', baseUrl: 'https://exemplo.test/v1', model: 'gemini-3.5-flash' }, {} as any);
  assert.strictEqual(chainGemini.length, 2, 'flash ganha modelo reserva flash-lite sem chave nova');
  assert.strictEqual(chainGemini[1].model, 'gemini-3.5-flash-lite');
  assert.ok(isTransientInfraError('[Lexicógrafo API Error HTTP 503 via x]: high demand UNAVAILABLE'));
  const dlqPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dlq-')), 'failed.json');
  const dlq = new DeadLetterQueue(dlqPath);
  dlq.recordFailure('https://exemplo.test/feedback', 'feedback', 'HTTP 503 high demand');
  const second = dlq.recordFailure('https://exemplo.test/feedback', 'feedback', 'HTTP 503 high demand');
  assert.strictEqual(second.quarantined, false, 'falha transitória não quarentena');
  assert.strictEqual(dlq.isQuarantined('https://exemplo.test/feedback'), false);
  dlq.recordFailure('https://exemplo.test/ruim', 'ruim', 'Hard Gate do Zod');
  dlq.recordFailure('https://exemplo.test/ruim', 'ruim', 'Hard Gate do Zod');
  assert.strictEqual(dlq.isQuarantined('https://exemplo.test/ruim'), true, 'falha de conteúdo quarentena');
  console.log('✅ DLQ: transitório não quarentena, conteúdo quarentena');

  // Observabilidade
  const report = generateHealthReport([]);
  assert.ok(report.includes('Relatório de Saúde'), 'relatório gerado');
  assert.ok(report.includes('07-ia-e-design'), 'relatório cobre o domínio 07');
  console.log('✅ Fase 5: relatório de saúde');

  // Correções 23/12/2026 (análise externa): travas de publicação
  assert.strictEqual(isFixtureUrl('https://example.com/sweller'), true, 'example.com é fixture');
  assert.strictEqual(isFixtureUrl('https://m3.material.io/foundations/elevation/overview'), false, 'fonte real não é fixture');
  assert.strictEqual(titleMatchesCandidate('Material Design', 'Elevation and Surface Light'), false, 'título divergente bloqueado');
  assert.strictEqual(titleMatchesCandidate('Elevation and Surface Light', 'Elevation and Surface Light'), true);
  assert.strictEqual(titleMatchesCandidate("Fitts's Law", 'Fitts Law'), true, 'normalização de apóstrofo');
  const fm: any = {
    title: 'Elevation and Surface Light', slug: 'elevation-and-surface-light', id: 'x',
    domain: '04-design-systems', subdomain: 'componentes', status: 'canonical', version: '1.0.0',
    created_at: '2026-11-06T00:00:00Z', updated_at: '2026-11-06T00:00:00Z', summary: 'resumo qualquer aqui',
    tags: ['ds'], aliases: [], academic_anchors: ['Google (2014)'],
    audit: { status: 'APPROVED', auditor: 'academic-auditor-v1', audited_at: '2026-11-06T00:00:00Z', academic_anchor_added: [] },
    sources: [{ title: 'inventada', url: 'https://example.com/x', type: 'article', accessed_at: '2026-11-06' }],
    cross_references: [],
  };
  const stamped = applyDeterministicMetadata('---\ntitle: "Elevation and Surface Light"\n---\n\n# 1. Definição Canônica\ncorpo', fm, {
    sourceUrl: 'https://m3.material.io/foundations/elevation/overview',
    sourceTitle: 'Elevation and Surface Light',
    now: new Date('2026-12-23T20:00:00Z'),
  });
  assert.ok(!stamped.markdown.includes('2026-11-06'), 'data do prompt não sobrevive');
  assert.ok(!stamped.markdown.includes('example.com'), 'fonte inventada não sobrevive');
  assert.ok(stamped.markdown.includes('https://m3.material.io/foundations/elevation/overview'), 'fonte ingerida gravada pelo código');
  assert.strictEqual(stamped.frontmatter.audit.auditor, 'llm-auditor-v1', 'auditor nomeado honestamente');
  assert.strictEqual(stamped.frontmatter.created_at, '2026-12-23T20:00:00.000Z');
  assert.throws(() => assertPublishable({ ...fm, title: 'Material Design', sources: [] }, { conceito: 'Elevation and Surface Light' }), /diverge/);
  assert.throws(() => assertPublishable(fm, {}), /fixture/);
  // Orçamento: flash cheio (12/12) com flash-lite livre na cadeia não adia
  const ledgerPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-')), 'uso.json');
  const ledger = new UsageLedger(ledgerPath, {} as any);
  const base = 'https://generativelanguage.googleapis.com/v1beta/openai';
  for (let i = 0; i < 12; i++) ledger.recordLlmCall(base, 'gemini-3.5-flash');
  const ratio = ledger.llmChainRatio([[{ baseUrl: base, model: 'gemini-3.5-flash' }, { baseUrl: base, model: 'gemini-3.5-flash-lite' }]]);
  assert.strictEqual(ratio, 0, 'cadeia usa o modelo livre da reserva');
  assert.strictEqual(adaptBatchPlan({ requestedBatch: 1, requestedMaxAttempts: 3, worstLlmRatio: ratio }).deferred, false, 'rodada não adia com reserva livre');
  // Despublicados não voltam; Elevation voltou à fila
  const fila2 = loadFila()!;
  const all = fila2.dominios.flatMap((d) => d.candidatos);
  assert.strictEqual(all.find((c) => c.conceito === 'Elevation and Surface Light')?.status, 'pendente', 'Elevation devolvido à fila');
  for (const nome of ['Cognitive Load', 'Laws of UX', 'Material Design', 'Feedback']) {
    assert.strictEqual(all.find((c) => c.conceito === nome)?.status, 'despublicado', nome + ' registrado despublicado');
  }
  const sel = selectNextCandidates(fila2, 10, {});
  assert.ok(!sel.candidates.some((c) => ['Cognitive Load', 'Laws of UX', 'Material Design', 'Feedback'].includes(c.conceito)), 'despublicado nunca é selecionado');
  console.log('✅ Travas 23/12: título, fixture, metadados do código, orçamento com reserva, despublicados');

  console.log('\nTodos os testes da reestruturação passaram.');
}

main().catch((err) => {
  console.error('❌ Teste da reestruturação falhou:', err);
  process.exit(1);
});
