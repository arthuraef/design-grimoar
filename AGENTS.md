# Arquitetura e Regras de Engenharia — Projeto Design Grimoar

## Modelo: redação com editor (23/12/2026)

O Grimoar deixou de ser gerador autônomo de verbetes. É uma redação
com IA e um editor: **Arthur**. Volume não é vantagem; o gargalo é a
leitura dele, intencional.

- **Pauta humana é a entrada:** `taxonomia/pauta.json` registra
  conceito, pergunta que o verbete responde, fonte primária, fonte
  secundária e a **nota do curador** (texto de Arthur). O pipeline só
  consome item `pronta` (pergunta + fontes + nota preenchidos), lote
  de 1 por rodada diária (09:00 America/Recife).
- **Publicação via PR:** branch `verbete/<slug>` + PR com verbete,
  afirmações e relatório de verificação. **Nunca commit direto no
  main**; o merge de Arthur publica e marca `status: revisado`.
  Teto de 3 PRs de verbete abertos — sem confirmar a contagem, nenhum
  PR novo abre.
- **Rodízio de domínios (Arthur, 27/12/2026):** domínios
  descongelados. Um verbete de domínio diferente por dia; um
  domínio só volta a ser elegível depois que os sete tiverem um
  verbete novo no ciclo (Research conta como 05). Elegibilidade
  determinística do estado (`dominiosElegiveis` em
  `src/utils/pauta.ts`, histórico = itens `em-pr`/`publicada`).
  As pautas de expansão que Arthur colou em 27/12/2026 (Pauta 01:
  80 verbetes; Pauta 02: mais 80) são **backlog**
  (`taxonomia/backlog.json`, origem marcada por item; dentro do
  domínio, pauta-01 antes da pauta-02, salvo decisão dele): item só
  entra na pauta quando ele aprovar pergunta/fontes e escrever a
  nota do curador. Nomes de exibição são os da pauta dele (03
  Visual Design, 06 Componentes); diretórios/URLs não mudam.
- `taxonomia/fila.json` é **banco de sugestões** para montar pauta;
  a seleção automática dela está desligada.
- Formato do verbete: 7 seções de decisão sem número (Em essência;
  Quando usar, quando não usar; Exemplo: certo × errado; Força da
  evidência; Confusões comuns; Fontes ligadas às afirmações; Nota do
  curador). Métricas e impacto só com evidência citada.
- Sem ASR/podcast no pipeline (candidato de podcast só com fonte
  textual) e sem stealth/jitter: com PR e cadência diária, não há
  ritmo para disfarçar. Embeddings são ferramenta opcional local;
  duplicata se resolve com trava por conceito + revisão no PR.

## Stack

- **Pipeline:** TypeScript (`src/stages/`, `src/plugins/`,
  `src/utils/`), rodado no GitHub Actions (workflow preparado em
  `workflows-preparados/`; Arthur aplica em `.github/workflows/`).
- **Ingestão:** local (fetch + Readability, robots respeitado) com
  Firecrawl como reserva. Job de ingestão **somente leitura**, sem
  `GITHUB_TOKEN` de escrita; quem abre PR não lê a web.
- **LLM:** cadeia resiliente por papel (lexicógrafo/afirmações e
  verificador separados), orçamentos internos em `RESILIENCIA.md`.
- **SSOT e site:** GitHub + GitHub Pages (Astro em `docs/`).

## Regras inegociáveis

1. **Separação cognitivo vs. determinístico:** LLM não faz scraping,
   não grava metadado (datas, URLs, autoria, status são do código),
   não decide domínio nem título, e não escreve a nota do curador.
2. **Afirmação ancorada antes da redação:** a etapa 1b extrai
   afirmações com trecho literal da fonte; a redação escreve só a
   partir delas; fato fora da lista reprova.
3. **Verificador só aprova/reprova:** código confere trecho na fonte
   guardada, DOI no Crossref e título = pauta; o 2º LLM só aponta
   fato sem apoio. Ninguém reescreve por cima de ninguém.
4. **Menor privilégio:** o processo que lê a web não contém
   credencial de escrita; o que abre PR não lê a web.
5. **Hard gate de schema:** todo verbete passa por Zod
   (`src/schema.ts`, formato novo + legado) antes do PR; sem
   `nota_curador`, não sai de rascunho.
6. **Nomenclatura:** termos técnicos consagrados em inglês; tradução
   PT-BR uma vez, na primeira menção.
7. **Resiliência antes do limite (21/12/2026):** nenhuma dependência
   externa sem orçamento interno com margem, timeout duro e
   adiamento gracioso. Limite nunca vira falha do verbete nem
   quarentena: usa menos, troca de ferramenta ou adia. Detalhe em
   `RESILIENCIA.md`.
8. **Transparência:** verbete novo é "rascunho por IA, revisado por
   Arthur em [data]". Nenhum selo que sugira revisão acadêmica.

- **Diretrizes editoriais da Pauta 02 (Arthur, 27/12/2026):**
  diferenciar teoria científica de framework profissional;
  registrar controvérsias e limitações do conceito; não reduzir o
  conceito à aplicação em interface.
