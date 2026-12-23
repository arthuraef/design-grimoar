import dotenv from 'dotenv';
dotenv.config();
process.env.NODE_ENV = process.env.NODE_ENV || 'test';

import { Context } from '@deepseek-ai/cordis';
import { SynthesizerService } from './plugins/plugin-synthesizer/synthesizer.js';
import { AcademicValidatorService } from './plugins/plugin-academic-validator/validator.js';
import { VerificationLoopController } from './plugins/verification-loop.js';
import synthesizerPlugin from './plugins/plugin-synthesizer/index.js';
import academicValidatorPlugin from './plugins/plugin-academic-validator/index.js';
import { PautaItem } from './utils/pauta.js';
import { Afirmacao } from './stages/stage1b-afirmacoes.js';
import { FonteIngerida } from './stages/stage1-ingestion.js';

/**
 * Loop da redação: afirmações → redação → verificação (código + 2º
 * LLM) → Zod. Reprovação volta para a etapa certa; ninguém reescreve.
 */

const item: PautaItem = {
  conceito: 'Affordance',
  slug: 'affordance',
  pergunta: 'Como saber se um elemento comunica sozinho o que dá para fazer com ele?',
  fonte_primaria: { titulo: 'Gibson', url: 'https://www.routledge.com/The-Ecological-Approach-to-Visual-Perception/Gibson/p/book/9781848725782' },
  fonte_secundaria: { titulo: 'Norman', url: 'https://mitpress.mit.edu/books/design-everyday-things' },
  dominio: '02-ux-interaction-design',
  subdominio: '02-affordances-e-signifiers',
  nota_curador: 'Nota de teste do curador, com tamanho suficiente.',
  status: 'pronta',
};

const TEXTO =
  'An affordance is a relation between the properties of an object and the capabilities of the agent. ' +
  'Gibson introduced affordances in ecological psychology to describe action possibilities in the environment. ' +
  'Norman adapted the concept to design, distinguishing perceived affordances from signifiers that signal them.';

const fontes: FonteIngerida[] = [
  { tipo: 'primaria', titulo: 'Gibson', url: item.fonte_primaria!.url, acessadoEm: '2026-12-23', texto: TEXTO, hash: 'h' },
  { tipo: 'secundaria', titulo: 'Norman', url: item.fonte_secundaria!.url, acessadoEm: '2026-12-23', texto: TEXTO, hash: 'h' },
];

const afirmacoes: Afirmacao[] = [
  { id: 'A1', texto: 'Affordance é relação entre objeto e capacidades do agente.', trecho: 'An affordance is a relation between the properties of an object and the capabilities of the agent', fonte: 'primaria' },
  { id: 'A2', texto: 'Gibson introduziu affordances na psicologia ecológica.', trecho: 'Gibson introduced affordances in ecological psychology to describe action possibilities', fonte: 'primaria' },
  { id: 'A3', texto: 'Norman distinguiu affordance percebida de signifier.', trecho: 'distinguishing perceived affordances from signifiers that signal them', fonte: 'secundaria' },
];

function rascunho(titulo = 'Affordance'): string {
  return `---
title: "${titulo}"
summary: "Affordance é a relação entre o objeto e o que o agente consegue fazer com ele."
tags: ["usabilidade"]
aliases: ["Potencial de Ação"]
academic_anchors: ["Gibson (1979)", "Norman (1988)"]
forca_evidencia: "heuristica"
forca_evidencia_nota: "Conceito teórico consolidado; não sustenta métrica direta."
cross_references: ["[[Signifier]]"]
---

## Em essência

Affordance é relação entre objeto e agente [A1].

## Quando usar, quando não usar

**Use quando**
- O elemento precisa comunicar a ação possível [A1].

**Evite quando**
- Só há sinal visual sem ação real por trás [A3].

## Exemplo: certo × errado

Certo: maçaneta que sugere puxar. Errado: porta que parece empurrar mas só puxa.

## Força da evidência

Heurística teórica [A2]; não sustenta número de conversão.

## Confusões comuns

- Signifier: o sinal que comunica a affordance [A3].

## Fontes

- Fonte primária — sustenta [A1], [A2]. Fonte secundária — sustenta [A3].

## Nota do curador

{{NOTA_CURADOR}}
`;
}

const llmAprova = async () => JSON.stringify({ status: 'APPROVED', sem_apoio: [], critique: 'ok' });

async function run() {
  console.log('========================================================================');
  console.log('🧪 TESTES: LOOP DA REDAÇÃO (afirmações → redação → verificação)');
  console.log('========================================================================\n');
  let passed = 0;
  let failed = 0;
  const assert = (cond: boolean, nome: string) => {
    if (cond) { console.log(`✅ [PASS] ${nome}`); passed++; }
    else { console.error(`❌ [FAIL] ${nome}`); failed++; }
  };

  // Serviços instanciam com os prompts oficiais novos
  assert(new SynthesizerService({ promptPath: 'prompts/step2-lexicographer.md' }) !== undefined, 'lexicógrafo com prompt novo');
  assert(new AcademicValidatorService({ promptPath: 'prompts/step3-verificador.md' }) !== undefined, 'verificador com prompt novo');

  // Nominal: aprova na 1ª, entrega rascunho pronto para PR
  const nominal = new VerificationLoopController({
    maxAttempts: 3,
    deps: { extrair: async () => afirmacoes, redigir: async () => rascunho(), llmVerificador: llmAprova },
  });
  const r1 = await nominal.runLoop({ item, fontes });
  assert(r1.success === true && r1.attemptsUsed === 1, 'nominal aprova na 1ª tentativa');
  assert(r1.frontmatter.status === 'rascunho', 'entrega rascunho (publica só no merge)');
  assert(r1.frontmatter.verificacao?.afirmacoes_conferidas === '3/3', 'afirmações conferidas 3/3');
  assert(r1.finalMarkdown.includes('Nota de teste do curador'), 'nota da pauta inserida pelo código');

  // Título divergente reprova e volta para a redação com feedback
  let redacoes = 0;
  const recupera = new VerificationLoopController({
    maxAttempts: 3,
    deps: {
      extrair: async () => afirmacoes,
      redigir: async (_item, _af, opts) => {
        redacoes++;
        if (redacoes === 1) return rascunho('Material Design');
        assert(opts?.feedback !== undefined, 'redação recebe feedback da verificação');
        return rascunho();
      },
      llmVerificador: llmAprova,
    },
  });
  const r2 = await recupera.runLoop({ item, fontes });
  assert(r2.attemptsUsed === 2, 'recupera na 2ª tentativa após título divergente');
  assert(r2.history[0].passed === false && r2.history[1].passed === true, 'histórico registra reprovação e aprovação');

  // Trecho que não confere volta para a EXTRAÇÃO, não para a redação
  let extracoes = 0;
  const trechoRuim: Afirmacao[] = afirmacoes.map((a) => ({ ...a, trecho: 'trecho inventado que nao existe na fonte guardada' }));
  const reextrai = new VerificationLoopController({
    maxAttempts: 3,
    deps: {
      extrair: async (_item, _fontes, opts) => {
        extracoes++;
        if (extracoes === 1) return trechoRuim;
        assert(Boolean(opts?.feedback), 'extração recebe feedback do trecho reprovado');
        return afirmacoes;
      },
      redigir: async () => rascunho(),
      llmVerificador: llmAprova,
    },
  });
  const r3 = await reextrai.runLoop({ item, fontes });
  assert(r3.attemptsUsed === 2 && extracoes === 2, 'trecho reprovado re-extrai afirmações');

  // Limite estrito de tentativas
  const semSaida = new VerificationLoopController({
    maxAttempts: 3,
    deps: {
      extrair: async () => afirmacoes,
      redigir: async () => rascunho('Outro Conceito'),
      llmVerificador: llmAprova,
    },
  });
  let falhou = false;
  try {
    await semSaida.runLoop({ item, fontes });
  } catch (err: any) {
    falhou = err.message.includes('após 3 tentativas');
  }
  assert(falhou, 'para estritamente após 3 tentativas');

  // Registro no Cordis
  const ctx = new Context();
  assert((await ctx.plugin(synthesizerPlugin)) !== undefined, 'plugin lexicógrafo registra');
  assert((await ctx.plugin(academicValidatorPlugin)) !== undefined, 'plugin verificador registra');
  assert((ctx as any).synthesizer !== undefined, 'ctx.synthesizer disponível');
  assert((ctx as any).academicValidator !== undefined, 'ctx.academicValidator disponível');

  console.log(`\n📊 RESULTADO FINAL: ${passed} passaram, ${failed} falharam.`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Erro na execução dos testes:', err);
  process.exit(1);
});
