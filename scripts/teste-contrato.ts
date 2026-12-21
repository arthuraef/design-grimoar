/**
 * Teste de contrato (Fase 5): verifica se endpoints/modelos configurados
 * ainda respondem, antes de quebrarem a rodada de publicação.
 * Uso: npm run teste:contrato  (sem chaves, só testa o que estiver configurado)
 */
import { buildProviderChain } from '../src/utils/llm-chain.js';
import { embedLocal } from '../src/utils/local-embeddings.js';
import { loadFila, selectNextCandidates } from '../src/utils/fila.js';

async function main() {
  let failures = 0;
  const check = (name: string, ok: boolean, detail = '') => {
    console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`);
    if (!ok) failures++;
  };

  // Fila editorial
  const fila = loadFila();
  check('fila.json carregável', !!fila);
  if (fila) {
    const next = selectNextCandidates(fila, 1, {});
    check('próximo candidato selecionável', next.candidates.length > 0, next.candidates[0]?.conceito);
  }

  // Embeddings locais
  const vector = await embedLocal('teste de contrato de embeddings', 'query');
  check('embeddings locais (ONNX)', !!vector && vector.length === 384, vector ? `${vector.length} dims` : 'modelo indisponível');

  // Provedores LLM configurados (só os com chave presente)
  for (const role of ['LEXICOGRAPHER', 'ACADEMIC_AUDITOR'] as const) {
    const chain = buildProviderChain(role, {
      apiKey: process.env[`${role}_API_KEY`],
      baseUrl: process.env[`${role}_BASE_URL`] || 'https://generativelanguage.googleapis.com/v1beta/openai',
      model: process.env[`${role}_MODEL`] || 'gemini-3.5-flash-lite',
    });
    if (!chain.length) {
      console.log(`ℹ️ ${role}: nenhum provedor com chave no ambiente (nada a testar).`);
      continue;
    }
    for (const provider of chain) {
      try {
        const response = await fetch(`${provider.baseUrl}/models`, {
          headers: { Authorization: `Bearer ${provider.apiKey}` },
          signal: AbortSignal.timeout(15000),
        });
        check(`${role} ${provider.name}/${provider.model}`, response.ok, `HTTP ${response.status}`);
      } catch (err: any) {
        check(`${role} ${provider.name}/${provider.model}`, false, err.message);
      }
    }
  }

  // Firecrawl (reserva) — só verifica se a chave existir
  if (process.env.FIRECRAWL_API_KEY) {
    console.log('ℹ️ Firecrawl: chave presente (reserva v2); sem chamada de scrape no teste de contrato para não gastar cota.');
  } else {
    console.log('ℹ️ Firecrawl: sem chave; ingestão local é o caminho principal.');
  }

  if (failures > 0) {
    console.error(`\nTeste de contrato: ${failures} falha(s).`);
    process.exit(1);
  }
  console.log('\nTeste de contrato: tudo respondendo.');
}

main();
