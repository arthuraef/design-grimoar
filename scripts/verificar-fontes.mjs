#!/usr/bin/env node
/**
 * Manutenção semanal das fontes (redação com editor).
 *
 * Checa, sem LLM e sem escrita no repo:
 * 1. links das fontes citadas nos verbetes (fontes[] novo + sources[]
 *    legado): HEAD/GET com timeout, orçamento de URLs e ritmo;
 * 2. hash do texto guardado em taxonomia/_staging/<slug>/fonte.md:
 *    relê a URL, extrai texto de forma grosseira e compara o hash
 *    normalizado — divergência significa "a fonte mudou desde a
 *    ingestão; Arthur decide se o verbete precisa de correção".
 *
 * Falha de rede não reprova nada: entra no relatório como
 * "inacessível agora". Exit code 0 sempre (exceto erro de uso); o
 * workflow abre issue quando há divergência/link quebrado.
 *
 * Uso: node scripts/verificar-fontes.mjs [--saida relatorio-fontes.md]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const saidaIdx = args.indexOf('--saida');
const saida = saidaIdx !== -1 ? args[saidaIdx + 1] : 'relatorio-fontes.md';
const MAX_URLS = parseInt(process.env.VERIFICAR_FONTES_MAX_URLS || '60', 10);
const TIMEOUT_MS = parseInt(process.env.VERIFICAR_FONTES_TIMEOUT_MS || '10000', 10);
const CONCORRENCIA = 3;

function normalizar(texto) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function hashDoTexto(texto) {
  return crypto.createHash('sha256').update(normalizar(texto)).digest('hex');
}

function* arquivosMd(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* arquivosMd(full);
    else if (entry.isFile() && entry.name.endsWith('.md')) yield full;
  }
}

/** URLs de fontes citadas nos verbetes (frontmatter fontes/sources). */
function urlsCitadas() {
  const urls = new Map(); // url -> [arquivos]
  for (const file of arquivosMd('taxonomia')) {
    if (file.includes(`${path.sep}_staging${path.sep}`) || file.includes(`${path.sep}_archive${path.sep}`)) continue;
    const conteudo = fs.readFileSync(file, 'utf-8');
    const fm = conteudo.match(/^---\n([\s\S]*?)\n---/);
    if (!fm) continue;
    for (const m of fm[1].matchAll(/url:\s*["']?(https?:\/\/[^\s"']+)["']?/g)) {
      const url = m[1];
      if (!urls.has(url)) urls.set(url, []);
      urls.get(url).push(file);
    }
  }
  return urls;
}

/** Fontes guardadas no staging com hash para comparar. */
function fontesDoStaging() {
  const staging = path.resolve('taxonomia/_staging');
  const out = [];
  if (!fs.existsSync(staging)) return out;
  for (const entry of fs.readdirSync(staging, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const fontePath = path.join(staging, entry.name, 'fonte.md');
    if (!fs.existsSync(fontePath)) continue;
    const conteudo = fs.readFileSync(fontePath, 'utf-8');
    const re = /## Fonte (primaria|secundaria): (.+)\n\n- URL: (\S+)\n(?:- DOI: \S+\n)?- Acessado em: (\S+)\n- Hash do texto \(sha256 normalizado\): (\S+)/g;
    for (const m of conteudo.matchAll(re)) {
      out.push({ slug: entry.name, tipo: m[1], titulo: m[2], url: m[3], acessadoEm: m[4], hash: m[5] });
    }
  }
  return out;
}

async function buscar(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'DesignGrimoarCurator/2.0 (verificacao semanal de fontes)' },
    });
    const texto = response.ok ? await response.text() : '';
    return { status: response.status, texto };
  } catch (err) {
    return { status: 0, texto: '', erro: err.name === 'AbortError' ? `timeout ${TIMEOUT_MS}ms` : err.message };
  } finally {
    clearTimeout(timer);
  }
}

/** Extração grosseira de texto (só para hash de mudança, não é ingestão). */
function textoGrosseiro(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/gi, ' ');
}

async function emLotes(itens, fn) {
  const resultados = [];
  for (let i = 0; i < itens.length; i += CONCORRENCIA) {
    resultados.push(...(await Promise.all(itens.slice(i, i + CONCORRENCIA).map(fn))));
  }
  return resultados;
}

async function main() {
  const citadas = urlsCitadas();
  const staging = fontesDoStaging();
  const urls = [...new Set([...citadas.keys(), ...staging.map((f) => f.url)])].slice(0, MAX_URLS);
  console.log(`[verificar-fontes] ${urls.length} URL(s) para checar (orçamento ${MAX_URLS}).`);

  const checagens = await emLotes(urls, async (url) => ({ url, ...(await buscar(url)) }));
  const porUrl = new Map(checagens.map((c) => [c.url, c]));

  const quebrados = [];
  const inacessiveis = [];
  for (const c of checagens) {
    if (c.status === 404 || c.status === 410) quebrados.push(c);
    else if (c.status === 0 || c.status >= 400) inacessiveis.push(c);
  }

  const divergencias = [];
  for (const fonte of staging) {
    const checagem = porUrl.get(fonte.url);
    if (!checagem || !checagem.texto) continue;
    const hashAtual = hashDoTexto(textoGrosseiro(checagem.texto));
    // O hash do staging é do texto extraído na ingestão (Readability);
    // aqui a extração é grosseira, então divergência é sinal para
    // olhar, não prova de mudança de conteúdo.
    if (hashAtual !== fonte.hash) divergencias.push({ ...fonte, hashAtual });
  }

  const linhas = [
    '# Manutenção de fontes — Design Grimoar',
    '',
    `Gerado em ${new Date().toISOString()} por scripts/verificar-fontes.mjs (sem LLM).`,
    '',
    `- URLs checadas: ${urls.length}`,
    `- Links quebrados (404/410): ${quebrados.length}`,
    `- Inacessíveis agora (rede/403/5xx/timeout): ${inacessiveis.length}`,
    `- Fontes do staging com hash divergente do site atual: ${divergencias.length}`,
    '',
    '## Links quebrados',
    '',
    ...(quebrados.length
      ? quebrados.map((c) => `- HTTP ${c.status} ${c.url} — citado em ${(citadas.get(c.url) || []).join(', ') || 'staging'}`)
      : ['- Nenhum.']),
    '',
    '## Inacessíveis agora (não é reprovação; olhar na próxima semana)',
    '',
    ...(inacessiveis.length
      ? inacessiveis.map((c) => `- ${c.status ? `HTTP ${c.status}` : c.erro} ${c.url}`)
      : ['- Nenhum.']),
    '',
    '## Hash divergente (fonte pode ter mudado desde a ingestão)',
    '',
    ...(divergencias.length
      ? divergencias.map(
          (d) => `- ${d.slug} (fonte ${d.tipo}, acessada em ${d.acessadoEm}): ${d.url} — conferir se o verbete continua fiel`
        )
      : ['- Nenhuma fonte do staging divergiu.']),
    '',
  ];
  fs.writeFileSync(saida, linhas.join('\n'), 'utf-8');
  console.log(`[verificar-fontes] relatório em ${saida}: ${quebrados.length} quebrado(s), ${divergencias.length} divergência(s).`);

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `quebrados=${quebrados.length}\ndivergencias=${divergencias.length}\n`
    );
  }
}

main().catch((err) => {
  console.error('[verificar-fontes] erro inesperado (relatório não gerado):', err);
  process.exit(1);
});
