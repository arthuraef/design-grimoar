import { fetchWithTimeout } from './resiliencia.js';

/**
 * Teto de PRs de verbete abertos (plano §5/§6): com 3 PRs aguardando
 * a revisão de Arthur, a rodada diária não abre outro — o gargalo é a
 * leitura dele, intencional.
 *
 * Comportamento seguro sem token ou sem confirmação da API: NÃO abre
 * PR novo e registra o motivo. Abrir sem confirmar furaria o teto em
 * silêncio; adiar um dia não custa nada.
 */

export const TETO_PRS_ABERTOS = 3;
export const PREFIXO_BRANCH_VERBETE = 'verbete/';

export interface GithubPrOptions {
  token?: string;
  repo?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

function repoPadrao(options: GithubPrOptions): string {
  return options.repo || process.env.GITHUB_REPO || 'arthuraef/design-grimoar';
}

function tokenPadrao(options: GithubPrOptions): string | undefined {
  return options.token ?? process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
}

export interface ContagemPrs {
  /** null = não foi possível confirmar (sem token/erro de API). */
  abertos: number | null;
  branches: string[];
  motivo?: string;
}

/** Conta PRs abertos cuja branch começa com verbete/. */
export async function contarPrsDeVerbeteAbertos(options: GithubPrOptions = {}): Promise<ContagemPrs> {
  const token = tokenPadrao(options);
  if (!token) {
    return {
      abertos: null,
      branches: [],
      motivo: 'sem GITHUB_TOKEN/GH_TOKEN para consultar PRs abertos',
    };
  }
  const repo = repoPadrao(options);
  const fetchFn = options.fetchFn ?? fetch;
  try {
    const response = await fetchWithTimeout(
      fetchFn,
      `https://api.github.com/repos/${repo}/pulls?state=open&per_page=100`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
      options.timeoutMs ?? 15000
    );
    if (!response.ok) {
      return { abertos: null, branches: [], motivo: `API do GitHub respondeu HTTP ${response.status} ao listar PRs` };
    }
    const prs = (await response.json()) as Array<{ head?: { ref?: string } }>;
    const branches = prs
      .map((pr) => pr.head?.ref || '')
      .filter((ref) => ref.startsWith(PREFIXO_BRANCH_VERBETE));
    return { abertos: branches.length, branches };
  } catch (err: any) {
    return { abertos: null, branches: [], motivo: `falha ao consultar PRs abertos: ${err.message}` };
  }
}

export interface DecisaoTetoPr {
  podeAbrir: boolean;
  abertos: number | null;
  teto: number;
  motivo: string;
}

/**
 * Decisão do teto: só abre com contagem confirmada abaixo do teto.
 * Sem confirmação, adia a rodada (registrado, sem alerta, sem gastar
 * LLM além do já gasto — por isso a checagem roda ANTES da redação).
 */
export async function podeAbrirPrDeVerbete(
  options: GithubPrOptions & { teto?: number } = {}
): Promise<DecisaoTetoPr> {
  const teto = options.teto ?? TETO_PRS_ABERTOS;
  const contagem = await contarPrsDeVerbeteAbertos(options);
  if (contagem.abertos === null) {
    return {
      podeAbrir: false,
      abertos: null,
      teto,
      motivo: `não foi possível confirmar quantos PRs de verbete estão abertos (${contagem.motivo}); por segurança nenhum PR novo é aberto nesta rodada`,
    };
  }
  if (contagem.abertos >= teto) {
    return {
      podeAbrir: false,
      abertos: contagem.abertos,
      teto,
      motivo: `${contagem.abertos} PR(s) de verbete aguardando revisão (teto ${teto}: ${contagem.branches.join(', ')}); rodada adiada até Arthur revisar`,
    };
  }
  return {
    podeAbrir: true,
    abertos: contagem.abertos,
    teto,
    motivo: `${contagem.abertos}/${teto} PR(s) de verbete abertos`,
  };
}

export interface PrAberto {
  numero: number;
  url: string;
}

/** Abre o PR via API REST (a branch já foi pushada pela etapa 5). */
export async function abrirPullRequest(
  input: { branch: string; titulo: string; corpo: string; base?: string },
  options: GithubPrOptions = {}
): Promise<PrAberto> {
  const token = tokenPadrao(options);
  if (!token) {
    throw new Error('[PR]: sem GITHUB_TOKEN/GH_TOKEN — impossível abrir PR; nada foi publicado no main.');
  }
  if (!input.branch.startsWith(PREFIXO_BRANCH_VERBETE)) {
    throw new Error(`[PR]: branch "${input.branch}" fora do padrão verbete/<slug>; abertura recusada.`);
  }
  const repo = repoPadrao(options);
  const fetchFn = options.fetchFn ?? fetch;
  const response = await fetchWithTimeout(
    fetchFn,
    `https://api.github.com/repos/${repo}/pulls`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({
        title: input.titulo,
        head: input.branch,
        base: input.base || 'main',
        body: input.corpo,
      }),
    },
    options.timeoutMs ?? 30000
  );
  if (!response.ok) {
    const detalhe = await response.text().catch(() => '');
    throw new Error(`[PR]: API do GitHub recusou abrir o PR (HTTP ${response.status}): ${detalhe.slice(0, 300)}`);
  }
  const pr = (await response.json()) as { number: number; html_url: string };
  return { numero: pr.number, url: pr.html_url };
}
