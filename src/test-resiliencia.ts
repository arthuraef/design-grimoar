/**
 * Testes de resiliência sistêmica: simulam limite atingido e provam
 * que o sistema se adapta (usa menos ou troca de ferramenta) em vez
 * de falhar, quarentenar candidato ou alertar.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert';
import {
  DeferredError,
  UsageLedger,
  adaptBatchPlan,
  isDeferredError,
  llmDailyBudgetForModel,
  parseRetryAfterMs,
} from './utils/resiliencia.js';
import { buildProviderChain, callLlmChain, LlmProvider } from './utils/llm-chain.js';
import { withExponentialBackoff } from './utils/retry.js';
import { FirecrawlScraperClient } from './plugins/plugin-ingestor/firecrawl-mcp.js';
import { LocalScraperClient, crawlDelayFromRobots } from './plugins/plugin-ingestor/local-scraper.js';
import { IngestorPlugin } from './plugins/plugin-ingestor/index.js';
import { VerificationLoopController } from './plugins/verification-loop.js';
import { allCandidatesFailed } from './utils/batch-report.js';

function tmpLedger(env: NodeJS.ProcessEnv = {}): { ledger: UsageLedger; file: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grimoar-resiliencia-'));
  const file = path.join(dir, 'uso.json');
  return { ledger: new UsageLedger(file, { ...process.env, ...env }), file };
}

const okFetch = (content: string) => (async () => ({
  ok: true,
  status: 200,
  headers: { get: () => null },
  json: async () => ({ choices: [{ message: { content } }] }),
  text: async () => '',
})) as any;

async function main() {
  // --- Retry-After: header, data e corpo do Gemini ---
  assert.strictEqual(parseRetryAfterMs('30'), 30000);
  assert.strictEqual(parseRetryAfterMs(null, 'Please retry in 1h28m19s'), (3600 + 28 * 60 + 19) * 1000);
  assert.strictEqual(parseRetryAfterMs(null, 'sem espera'), undefined);
  console.log('✅ Retry-After (header e corpo)');

  // --- Backoff respeita Retry-After e usa jitter ---
  const waits: number[] = [];
  let attempts = 0;
  const recovered = await withExponentialBackoff(
    async () => {
      attempts++;
      if (attempts < 3) {
        const e: any = new Error('HTTP 503');
        e.status = 503;
        e.retryAfterMs = 7000;
        throw e;
      }
      return 'ok';
    },
    { maxRetries: 3, initialDelayMs: 100, maxDelayMs: 30000, sleepFn: async (ms) => { waits.push(ms); }, randomFn: () => 0.5 }
  );
  assert.strictEqual(recovered, 'ok');
  assert.ok(waits.every((w) => w >= 7000), `espera nunca menor que o Retry-After: ${waits}`);
  console.log('✅ Backoff com jitter respeitando Retry-After');

  // --- Orçamento LLM esgotado no principal: pula sem gastar chamada e usa a reserva ---
  {
    const { ledger, file } = tmpLedger({ GRIMOAR_LLM_DAILY_BUDGET: '2', GRIMOAR_LLM_MIN_INTERVAL_MS: '0' });
    ledger.recordLlmCall('https://principal.test/v1', 'modelo-a');
    ledger.recordLlmCall('https://principal.test/v1', 'modelo-a');
    // Persistência: outra instância enxerga o contador (próxima rodada).
    const reloaded = new UsageLedger(file, { ...process.env, GRIMOAR_LLM_DAILY_BUDGET: '2' });
    assert.strictEqual(reloaded.llmUsageToday('https://principal.test/v1', 'modelo-a'), 2, 'contador persistido entre rodadas');

    const chain: LlmProvider[] = [
      { name: 'principal', apiKey: 'k', baseUrl: 'https://principal.test/v1', model: 'modelo-a' },
      { name: 'reserva', apiKey: 'k', baseUrl: 'https://reserva.test/v1', model: 'modelo-b' },
    ];
    let principalCalls = 0;
    const fetchFn = (async (url: string) => {
      if (String(url).includes('principal')) { principalCalls++; throw new Error('não deveria chamar'); }
      return okFetch('resposta da reserva')(url);
    }) as any;
    // Reserva também compartilha o orçamento global de teste (2): zera usando modelo distinto com orçamento próprio via env global não serve;
    // então registramos só no principal e a reserva tem contador próprio por host/modelo.
    const answer = await callLlmChain('Lexicógrafo', chain, [{ role: 'user', content: 'oi' }], 0.2, fetchFn, {}, { ledger: reloaded, sleepFn: async () => {} });
    assert.strictEqual(answer, 'resposta da reserva');
    assert.strictEqual(principalCalls, 0, 'principal em orçamento não recebe chamada');
    console.log('✅ Orçamento LLM: pula provedor esgotado sem gastar chamada, usa reserva');
  }

  // --- Todos em orçamento/cooldown: DeferredError, nenhuma chamada ---
  {
    const { ledger } = tmpLedger({ GRIMOAR_LLM_DAILY_BUDGET: '1', GRIMOAR_LLM_MIN_INTERVAL_MS: '0' });
    ledger.recordLlmCall('https://principal.test/v1', 'modelo-a');
    let calls = 0;
    const fetchFn = (async () => { calls++; return okFetch('x')(); }) as any;
    await assert.rejects(
      callLlmChain('Lexicógrafo', [{ name: 'principal', apiKey: 'k', baseUrl: 'https://principal.test/v1', model: 'modelo-a' }], [{ role: 'user', content: 'oi' }], 0.2, fetchFn, {}, { ledger, sleepFn: async () => {} }),
      (err: any) => isDeferredError(err) && err.scope === 'global'
    );
    assert.strictEqual(calls, 0, 'nenhuma chamada gasta quando tudo está em orçamento');
    console.log('✅ Orçamento total esgotado: adia (DeferredError), não falha');
  }

  // --- 429 abre cooldown persistido; próxima chamada pula direto para a reserva ---
  {
    const { ledger } = tmpLedger({ GRIMOAR_LLM_MIN_INTERVAL_MS: '0' });
    const chain: LlmProvider[] = [
      { name: 'principal', apiKey: 'k', baseUrl: 'https://principal.test/v1', model: 'gemini-3.5-flash-lite' },
      { name: 'reserva', apiKey: 'k', baseUrl: 'https://principal.test/v1', model: 'gemini-3.5-flash' },
    ];
    let principalCalls = 0;
    const fetchFn = (async (url: string, init: any) => {
      const model = JSON.parse(init.body).model;
      if (model === 'gemini-3.5-flash-lite') {
        principalCalls++;
        return { ok: false, status: 429, headers: { get: () => '3600' }, text: async () => 'quota exceeded', json: async () => ({}) };
      }
      return okFetch('reserva respondeu')(url);
    }) as any;
    const first = await callLlmChain('Lexicógrafo', chain, [{ role: 'user', content: 'oi' }], 0.2, fetchFn, {}, { ledger, sleepFn: async () => {} });
    assert.strictEqual(first, 'reserva respondeu');
    assert.strictEqual(principalCalls, 1, '429 não é retentado no mesmo provedor');
    const second = await callLlmChain('Lexicógrafo', chain, [{ role: 'user', content: 'oi' }], 0.2, fetchFn, {}, { ledger, sleepFn: async () => {} });
    assert.strictEqual(second, 'reserva respondeu');
    assert.strictEqual(principalCalls, 1, 'cooldown persistido: principal pulado na chamada seguinte');
    console.log('✅ 429: cooldown persistido + troca de modelo, sem retentativa queima-cota');
  }

  // --- Plano adaptativo do lote ---
  assert.strictEqual(adaptBatchPlan({ requestedBatch: 3, requestedMaxAttempts: 3, worstLlmRatio: 0.5 }).maxAttempts, 3);
  assert.strictEqual(adaptBatchPlan({ requestedBatch: 3, requestedMaxAttempts: 3, worstLlmRatio: 0.75 }).maxAttempts, 2);
  const near = adaptBatchPlan({ requestedBatch: 3, requestedMaxAttempts: 3, worstLlmRatio: 0.95 });
  assert.deepStrictEqual([near.batchSize, near.maxAttempts], [1, 1]);
  assert.strictEqual(adaptBatchPlan({ requestedBatch: 3, requestedMaxAttempts: 3, worstLlmRatio: 1 }).deferred, true);
  console.log('✅ Lote/tentativas encolhem ao aproximar do orçamento; no teto, adia');

  // --- Firecrawl: orçamento mensal esgotado não chama a API ---
  {
    const { ledger } = tmpLedger({ FIRECRAWL_MONTHLY_CREDIT_BUDGET: '1' });
    ledger.recordFirecrawlCredit();
    let calls = 0;
    const client = new FirecrawlScraperClient({
      apiKey: 'k',
      ledger,
      fetchFn: (async () => { calls++; throw new Error('não deveria chamar'); }) as any,
    });
    await assert.rejects(client.scrape('https://exemplo.test/artigo'), (err: any) => isDeferredError(err));
    assert.strictEqual(calls, 0);
    console.log('✅ Firecrawl: orçamento mensal interno segura antes do HTTP 402');
  }

  // --- Firecrawl 402: cooldown + adiamento, sem quarentena ---
  {
    const { ledger } = tmpLedger();
    const client = new FirecrawlScraperClient({
      apiKey: 'k',
      ledger,
      fetchFn: (async () => ({
        ok: false, status: 402, headers: { get: () => null },
        text: async () => 'credits exhausted', json: async () => ({}),
      })) as any,
    });
    await assert.rejects(client.scrape('https://exemplo.test/artigo'), (err: any) => isDeferredError(err));
    assert.ok(ledger.isBreakerOpen('firecrawl'), 'breaker do Firecrawl aberto após 402');
    console.log('✅ Firecrawl 402: circuit breaker + adiamento');
  }

  // --- Ingestão local: crawl-delay, 429 do host e robots ---
  assert.strictEqual(crawlDelayFromRobots('User-agent: *\nCrawl-delay: 30'), 30);
  assert.strictEqual(crawlDelayFromRobots('User-agent: outro\nCrawl-delay: 30'), undefined);
  {
    const { ledger } = tmpLedger();
    const fetchFn = (async (url: string) => {
      if (String(url).endsWith('/robots.txt')) {
        return { ok: true, status: 200, url, headers: { get: () => null }, arrayBuffer: async () => new TextEncoder().encode('User-agent: *\nAllow: /').buffer };
      }
      return { ok: false, status: 429, url, headers: { get: () => '120' }, arrayBuffer: async () => new TextEncoder().encode('slow down').buffer };
    }) as any;
    const scraper = new LocalScraperClient({ fetchFn, ledger, sleepFn: async () => {} });
    await assert.rejects(scraper.scrape('https://exemplo.test/artigo'), (err: any) => isDeferredError(err) && err.scope === 'candidato' && err.retryAfterMs === 120000);
    console.log('✅ Host 429: adiamento do candidato com Retry-After, fila segue');
  }

  // --- Ingestor: robots/429 local NÃO cai para Firecrawl ---
  {
    const ingestor = new IngestorPlugin({} as any, {});
    let firecrawlCalls = 0;
    (ingestor as any).localScraper = { scrape: async () => { throw new DeferredError('host pediu pausa', 'candidato', 60000); } };
    (ingestor as any).firecrawl = { scrape: async () => { firecrawlCalls++; throw new Error('não deveria'); } };
    await assert.rejects(ingestor.ingestWeb('https://exemplo.test/artigo'), (err: any) => isDeferredError(err));
    assert.strictEqual(firecrawlCalls, 0, 'pausa do host não é contornada via Firecrawl');
    console.log('✅ Ingestor não contorna robots/pausa do host via reserva');
  }

  // --- Loop da redação: verificador transitório não re-redige ---
  {
    let redacaoCalls = 0;
    const loop = new VerificationLoopController({
      maxAttempts: 3,
      deps: {
        extrair: async () => [{ id: 'A1', texto: 'afirmação de teste longa', trecho: 'trecho literal de teste', fonte: 'primaria' }] as any,
        redigir: async () => { redacaoCalls++; return 'rascunho'; },
        verificar: async () => { throw new DeferredError('verificador em cooldown', 'global'); },
      },
    });
    const item: any = { conceito: 'Teste', slug: 'teste', pergunta: 'Pergunta?', fonte_primaria: null, fonte_secundaria: null, dominio: '01-psicologia-cognitiva', subdominio: 'x', nota_curador: 'nota', status: 'pronta' };
    await assert.rejects(loop.runLoop({ item, fontes: [] }), (err: any) => isDeferredError(err));
    assert.strictEqual(redacaoCalls, 1, 'sem re-redação queimando chamada do lexicógrafo');
    console.log('✅ Verificador indisponível: adia sem re-redigir');
  }

  // --- Rodada só com adiamentos não é falha (workflow verde) ---
  assert.strictEqual(allCandidatesFailed([{ conceptName: 'X', url: 'u', sourceId: 's', success: false, deferred: true, errors: ['adiado'] }]), false);
  assert.strictEqual(allCandidatesFailed([{ conceptName: 'X', url: 'u', sourceId: 's', success: false, errors: ['erro'] }]), true);
  console.log('✅ Adiamento adaptativo não avermelha a rodada');

  // --- Cooldown de alerta ---
  {
    const { ledger } = tmpLedger();
    assert.strictEqual(ledger.alertInCooldown('Falha X', 3600_000), false);
    ledger.recordAlert('Falha X');
    assert.strictEqual(ledger.alertInCooldown('Falha X', 3600_000), true);
    assert.strictEqual(ledger.alertInCooldown('Falha Y', 3600_000), false);
    console.log('✅ Alerta com cooldown por assinatura (sem spam de issues)');
  }

  // --- Reserva externa OpenRouter: 503 nos dois Gemini -> reserva responde ---
  {
    const chain = buildProviderChain(
      'LEXICOGRAPHER',
      { apiKey: 'gk', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-3.5-flash' },
      { OPENROUTER_API_KEY: 'ork' } as any
    );
    assert.deepStrictEqual(chain.map((p) => p.model), ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'openrouter/free'],
      'ordem: flash -> flash-lite -> reserva externa');
    // Sem chave, cadeia idêntica à de hoje (só Gemini).
    const semChave = buildProviderChain(
      'LEXICOGRAPHER',
      { apiKey: 'gk', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-3.5-flash' },
      {} as any
    );
    assert.strictEqual(semChave.length, 2, 'sem OPENROUTER_API_KEY, nada muda');
    // Orçamento interno com margem abaixo do teto free (50/dia).
    assert.strictEqual(llmDailyBudgetForModel('openrouter/free', {} as any, 'https://openrouter.ai/api/v1'), 35);
    assert.strictEqual(llmDailyBudgetForModel('openai/gpt-oss-120b', {} as any, 'https://api.groq.com/openai/v1'), 24);

    const { ledger } = tmpLedger({ GRIMOAR_LLM_MIN_INTERVAL_MS: '0' });
    let openRouterBody: any = null;
    const fetchFn = (async (url: string, init: any) => {
      if (String(url).includes('openrouter.ai')) {
        openRouterBody = JSON.parse(init.body);
        return okFetch('verbete da reserva externa')(url);
      }
      return { ok: false, status: 503, headers: { get: () => null }, text: async () => 'high demand UNAVAILABLE', json: async () => ({}) };
    }) as any;
    const answer = await callLlmChain('Lexicógrafo', chain, [{ role: 'user', content: 'oi' }], 0.2, fetchFn,
      { response_format: { type: 'json_object' } }, { ledger, sleepFn: async () => {} });
    assert.strictEqual(answer, 'verbete da reserva externa', '503 duplo do Gemini cai para o OpenRouter');
    assert.strictEqual(openRouterBody.model, 'openrouter/free');
    assert.ok(!('response_format' in openRouterBody), 'response_format omitido no roteador free');
    console.log('✅ Reserva externa: 503 nos dois Gemini -> OpenRouter responde');
  }

  // --- Reserva externa também fora: adia, não falha nem quarentena ---
  {
    const chain = buildProviderChain(
      'LEXICOGRAPHER',
      { apiKey: 'gk', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-3.5-flash' },
      { OPENROUTER_API_KEY: 'ork' } as any
    );
    const { ledger } = tmpLedger({ GRIMOAR_LLM_MIN_INTERVAL_MS: '0' });
    const fetchFn = (async () => ({
      ok: false, status: 503, headers: { get: () => null },
      text: async () => 'high demand UNAVAILABLE', json: async () => ({}),
    })) as any;
    await assert.rejects(
      callLlmChain('Lexicógrafo', chain, [{ role: 'user', content: 'oi' }], 0.2, fetchFn, {}, { ledger, sleepFn: async () => {} }),
      (err: any) => isDeferredError(err) && err.scope === 'global'
    );
    console.log('✅ Todos os provedores fora: DeferredError (adia sem quarentena)');
  }

  console.log('\nTodos os testes de resiliência passaram.');
}

main().catch((err) => {
  console.error('❌ Teste de resiliência falhou:', err);
  process.exit(1);
});
