import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { VerbeteFrontmatter } from '../schema.js';
import { PautaItem, markPautaStatus } from '../utils/pauta.js';
import { assertProntoParaPr } from '../utils/publicacao.js';
import { abrirPullRequest, PREFIXO_BRANCH_VERBETE, PrAberto } from '../utils/github-pr.js';
import { ConceptLock } from '../utils/concept-lock.js';

const execFileAsync = promisify(execFile);

/**
 * ETAPA 5 — Publicação via PR (redação com editor).
 *
 * Nada commita direto no main: a etapa cria a branch verbete/<slug>,
 * commita nela o verbete + afirmações + relatório de verificação +
 * pauta marcada 'em-pr', faz push da branch e abre o PR pela API com
 * o GITHUB_TOKEN do workflow. Quem publica é o merge de Arthur.
 * Esta etapa não lê a web (menor privilégio: quem lê a web é a
 * ingestão, sem token de escrita).
 */

export type ExecFn = (
  file: string,
  args: string[],
  options?: { cwd?: string; timeout?: number }
) => Promise<{ stdout: string; stderr: string }>;

const execPadrao: ExecFn = async (file, args, options) => {
  const { stdout, stderr } = await execFileAsync(file, args, {
    cwd: options?.cwd,
    timeout: options?.timeout ?? 120000,
  });
  return { stdout: String(stdout), stderr: String(stderr) };
};

export interface PrVerbeteInput {
  item: PautaItem;
  frontmatter: VerbeteFrontmatter;
  markdown: string;
  afirmacoesJson: string;
  relatorioMarkdown: string;
}

export interface PrVerbeteResultado extends PrAberto {
  branch: string;
  verbetePath: string;
  commitHash: string;
}

export function corpoDoPr(input: PrVerbeteInput, duplicatas: string[] = []): string {
  const { item, frontmatter } = input;
  return [
    `## Verbete: ${item.conceito}`,
    '',
    `**Pergunta que responde:** ${item.pergunta ?? ''}`,
    '',
    `- Domínio: \`${item.dominio}/${item.subdominio}\``,
    `- Força da evidência: **${frontmatter.forca_evidencia ?? '?'}** — ${frontmatter.forca_evidencia_nota ?? ''}`,
    `- Afirmações com trecho conferido na fonte: **${frontmatter.verificacao?.afirmacoes_conferidas ?? '?'}**`,
    `- Fontes (da pauta): ${(frontmatter.fontes ?? []).map((f) => `${f.titulo} (${f.tipo})`).join('; ')}`,
    '',
    'Rascunho por IA a partir das afirmações ancoradas; a Nota do curador é o texto da pauta. Nada aqui está publicado: **o merge é a publicação** e marca o verbete como revisado.',
    '',
    'Arquivos para revisar:',
    `- Verbete: \`taxonomia/${item.dominio}/${item.subdominio}/${item.slug}.md\``,
    `- Afirmações ancoradas: \`taxonomia/_staging/${item.slug}/afirmacoes.json\``,
    `- Relatório de verificação: \`taxonomia/_staging/${item.slug}/verificacao.md\``,
    `- Fonte como lida na ingestão: \`taxonomia/_staging/${item.slug}/fonte.md\``,
    ...(duplicatas.length
      ? [
          '',
          `⚠️ Já existe verbete deste conceito no repo (${duplicatas.join(', ')}). Este PR é a reescrita no formato novo; ao mergear, consolidar/remover as cópias antigas.`,
        ]
      : []),
    '',
    'Checklist do editor (Arthur):',
    '- [ ] A resposta à pergunta está certa e útil para decidir?',
    '- [ ] Força da evidência honesta (sem inflar)?',
    '- [ ] Nota do curador é a sua, do jeito que você quer assinar?',
    '- [ ] Merge = publicar como revisado.',
    '',
  ].join('\n');
}

export async function abrirPrDoVerbete(
  input: PrVerbeteInput,
  options: {
    execFn?: ExecFn;
    fetchFn?: typeof fetch;
    token?: string;
    repo?: string;
    taxonomyDir?: string;
    pautaPath?: string;
    /** Testes: não executa git/API de verdade. */
    dryRun?: boolean;
  } = {}
): Promise<PrVerbeteResultado> {
  const { item, frontmatter } = input;
  assertProntoParaPr(frontmatter, item);

  const branch = `${PREFIXO_BRANCH_VERBETE}${item.slug}`;
  const taxonomyDir = path.resolve(options.taxonomyDir || 'taxonomia');
  const verbeteDir = path.join(taxonomyDir, item.dominio, item.subdominio);
  const verbetePath = path.join(verbeteDir, `${item.slug}.md`);
  const stagingDir = path.join(taxonomyDir, '_staging', item.slug);

  // Duplicatas existentes entram no corpo do PR para Arthur consolidar.
  let duplicatas: string[] = [];
  try {
    const lock = new ConceptLock(path.relative(process.cwd(), taxonomyDir) || 'taxonomia');
    const existente = lock.findPublished(item.conceito, item.slug);
    if (existente) duplicatas = [path.relative(process.cwd(), existente.filePath)];
  } catch {
    duplicatas = [];
  }

  const exec = options.execFn ?? execPadrao;
  const token = options.token ?? process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  const repo = options.repo || process.env.GITHUB_REPO || 'arthuraef/design-grimoar';

  if (!options.dryRun && !token) {
    throw new Error('[PR]: sem GITHUB_TOKEN/GH_TOKEN — PR não aberto e nada commitado no main.');
  }

  // Branch a partir do HEAD atual (main no workflow). Nunca commitar
  // na branch atual se ela for main/master: a trava é estrutural.
  const { stdout: branchAtual } = await exec('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
  const origem = branchAtual.trim();
  await exec('git', ['checkout', '-B', branch]);
  try {
    fs.mkdirSync(verbeteDir, { recursive: true });
    fs.mkdirSync(stagingDir, { recursive: true });
    fs.writeFileSync(verbetePath, input.markdown, 'utf-8');
    fs.writeFileSync(path.join(stagingDir, 'afirmacoes.json'), input.afirmacoesJson, 'utf-8');
    fs.writeFileSync(path.join(stagingDir, 'verificacao.md'), input.relatorioMarkdown, 'utf-8');
    // Pauta marcada em-pr dentro da branch: o merge traz para o main.
    markPautaStatus(item.slug, 'em-pr', options.pautaPath);

    const arquivos = [
      path.relative(process.cwd(), verbetePath),
      path.relative(process.cwd(), path.join(stagingDir, 'afirmacoes.json')),
      path.relative(process.cwd(), path.join(stagingDir, 'verificacao.md')),
      path.relative(process.cwd(), path.join(stagingDir, 'fonte.md')),
      path.relative(process.cwd(), options.pautaPath || path.resolve('taxonomia/pauta.json')),
    ].filter((rel) => fs.existsSync(path.resolve(rel)));

    for (const rel of arquivos) {
      await exec('git', ['add', rel]);
    }
    await exec('git', [
      'commit',
      '-m',
      `verbete(${item.slug}): rascunho de ${item.conceito} para revisão de Arthur`,
    ]);
    const { stdout: hash } = await exec('git', ['rev-parse', 'HEAD']);
    const commitHash = hash.trim();

    if (options.dryRun) {
      return { numero: 0, url: '(dry-run)', branch, verbetePath, commitHash };
    }

    // Push SÓ da branch do verbete (nunca main). Token vai na URL do
    // remote efêmero e nunca é logado.
    const pushTarget = `https://x-access-token:${token}@github.com/${repo.replace(/^\//, '')}.git`;
    await exec('git', ['push', '--force-with-lease', pushTarget, `${branch}:${branch}`], {
      timeout: 180000,
    });

    const pr = await abrirPullRequest(
      {
        branch,
        titulo: `Verbete: ${item.conceito} (rascunho para revisão)`,
        corpo: corpoDoPr(input, duplicatas),
        base: 'main',
      },
      { token, repo, fetchFn: options.fetchFn }
    );
    console.log(`🔀 [PR]: aberto #${pr.numero} ${pr.url} (branch ${branch})`);
    return { ...pr, branch, verbetePath, commitHash };
  } finally {
    // Volta para a branch de origem; o commit do verbete fica só na
    // branch verbete/<slug> (local e remota), nunca no main.
    if (origem && origem !== branch) {
      await exec('git', ['checkout', origem]).catch(() => {});
    }
  }
}
