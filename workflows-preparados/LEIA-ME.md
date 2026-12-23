# Workflows preparados (aplicar manualmente)

O conector GitHub não tem permissão para editar `.github/workflows/`.
Arthur: depois que a branch da redação entrar no `main`, copie os
arquivos desta pasta para `.github/workflows/` (mesmos nomes) e faça
push. Comando pronto, rodando na raiz do repo no seu Mac:

```bash
git pull
cp workflows-preparados/autonomous-curator.yml .github/workflows/autonomous-curator.yml
cp workflows-preparados/manutencao-fontes.yml .github/workflows/manutencao-fontes.yml
cp workflows-preparados/deploy.yml .github/workflows/deploy.yml
git add .github/workflows/
git commit -m "workflows: redação diária pauta→PR + manutenção semanal de fontes"
git push
```

O que muda em relação aos atuais:

1. `autonomous-curator.yml` — vira a **redação diária**:
   - cron de 20 min → **uma rodada por dia, 09:00 de Recife**
     (`0 12 * * *` UTC), lote de 1 verbete;
   - job `ingestao` **somente leitura** (`contents: read`), sem
     `GITHUB_TOKEN` no ambiente: seleciona a pauta pronta, confere o
     teto de **3 PRs de verbete abertos** e guarda as fontes no
     staging (artefato);
   - job `redacao` (escrita só aqui): baixa o staging, roda
     `npm test`, afirmações → redação → verificação e **abre PR**
     `verbete/<slug>`. Nada commita direto no `main`; quem publica é
     o seu merge;
   - sem pauta pronta (pergunta + fontes + nota do curador) ou com o
     teto atingido, a rodada encerra verde, sem PR e sem gastar LLM.
2. `manutencao-fontes.yml` — **novo**, segundas 09:00 de Recife:
   roda `scripts/verificar-fontes.mjs` (links citados + hash das
   fontes do staging) e abre issue se houver link quebrado ou
   divergência. Não altera nada sozinho.
3. `deploy.yml` — como já estava preparado: `npm ci && npm test`
   antes de compilar/publicar o site no GitHub Pages.

Secrets: os mesmos de hoje (`LEXICOGRAPHER_*`, `ACADEMIC_AUDITOR_*`,
`FIRECRAWL_API_KEY`, `OPENROUTER_API_KEY` opcional). Nenhum secret
novo; o PR usa o `GITHUB_TOKEN` do próprio workflow.

Até você copiar, os workflows atuais seguem valendo — ou seja, o cron
de 20 min continua ativo no `main` até a troca. Aplique logo após o
merge da redação para não rodar os dois modelos ao mesmo tempo.
