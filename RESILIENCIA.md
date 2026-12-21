# Resiliência sistêmica do Grimoar

Ordem de Arthur (21/12/2026): o sistema é feito para o erro **não**
ocorrer. Se uma ferramenta tem limite, o sistema se adapta para nunca
bater no limite — usa menos (orçamento com margem, ritmo menor, lote
menor) ou troca de ferramenta (cadeia de reservas). Alerta só quando a
adaptação esgota.

## Limites mapeados (documentados, com fonte)

| Dependência | Limite real | Fonte | Adaptação no código |
|---|---|---|---|
| Gemini API (LLM principal/reserva) | O Google **não publica** RPM/RPD por modelo; limites são **por projeto** (não por chave), visíveis no AI Studio, RPD reseta à meia-noite do Pacífico e "não são garantidos" | ai.google.dev/gemini-api/docs/rate-limits | Orçamento interno diário por modelo bem abaixo de qualquer teto plausível (flash-lite 300/dia, flash 12/dia, outros 240/dia; `GRIMOAR_LLM_DAILY_BUDGET` ajusta), contador persistido por dia do Pacífico, ritmo mínimo de 5s entre chamadas ao mesmo modelo, 429 abre cooldown pelo Retry-After e troca de modelo/provedor sem retentar queimando cota |
| OpenRouter free (reserva externa LLM, 21/12/2026) | Modelos `:free`: 20 req/min e **50 req/dia** sem compra de créditos (1.000/dia após US$ 10 acumulados), reset 00:00 UTC, sem teto de tokens; lista de modelos free muda sem aviso | openrouter.ai/docs (limits), conferido 21/12/2026 | Só entra na cadeia com `OPENROUTER_API_KEY` presente (secret do Actions; sem chave, cadeia idêntica à anterior). Modelo padrão `openrouter/free` (roteador escolhe um :free disponível; modelo específico some da lista). Orçamento interno **35 chamadas/dia** (70% do teto; `OPENROUTER_DAILY_BUDGET`), compartilhado lexicógrafo+auditor no ledger, ritmo 5s, breaker/DeferredError reaproveitados. `response_format` omitido nessa reserva (structured output não garantido no roteador; prompt exige JSON e parser é tolerante) |
| Groq free (alternativa, não recomendada) | Chat atual (gpt-oss-120b/20b, qwen3.8-27b): 30 req/min, 1.000 req/dia, **8.000 tokens/min**, 200.000 tokens/dia; llama-3.3-70b saiu do free em ago/2026 | console.groq.com/docs/rate-limits, conferido 21/12/2026 | Teto de tokens/min inviabiliza fonte longa + verbete numa chamada; por isso OpenRouter é a reserva. Código mantém suporte (`GROQ_API_KEY`, padrão `openai/gpt-oss-120b`, orçamento interno 24/dia) depois do OpenRouter na cadeia |
| Cron do curador | `*/20` = 72 janelas/dia; cada verbete custa no mínimo 2 chamadas LLM (lexicógrafo + auditor) e até 6 com 3 tentativas de verificação | `.github/workflows/autonomous-curator.yml` + `src/plugins/verification-loop.ts` | O plano da rodada encolhe lote/tentativas ao aproximar do orçamento (≥70%: tentativas ≤2; ≥90%: lote 1 e 1 tentativa; 100%: rodada adiada, verde, sem gastar chamada). Auditor fora do ar não dispara re-síntese |
| Firecrawl (reserva de ingestão) | Free: 1.000 créditos/mês, 1 crédito/página, 10 req/min em `/scrape`, 2 concorrentes; sem créditos, HTTP 402 | firecrawl.dev/pricing | Ingestão local é o caminho principal; orçamento interno de 700 créditos/mês (70% do teto; `FIRECRAWL_MONTHLY_CREDIT_BUDGET`), contador mensal persistido, timeout 60s, 402/429 abre circuit breaker e adia o candidato |
| Sites-fonte (ingestão local) | robots.txt (Disallow/Crawl-delay), HTTP 429/503 com Retry-After, timeout e tamanho de resposta | RFC 9309 + comportamento dos hosts | Robots proibiu ⇒ não raspa **nem via Firecrawl**; crawl-delay e ritmo por host persistidos (espera curta espera, longa adia o candidato e a fila segue); 429/503 adia sem contornar via reserva; download com teto de bytes em streaming e timeout |
| Embeddings ONNX locais | Download do modelo (Hugging Face) pode demorar/falhar; cache do Actions tem 10 GB/repo e entradas sem uso por 7 dias são removidas | docs.github.com/actions/reference/limits | Timeout de carga 120s e de inferência 30s, cooldown de retentativa, degradação para similaridade lexical + trava anti-duplicação (nunca publica duplicata conhecida) |
| API de embeddings (só se configurada) | Cota do provedor configurado | — | Orçamento interno mensal (200; `EMBEDDING_API_MONTHLY_BUDGET`), breaker próprio, timeout; falha degrada para vetor lexical, nunca bloqueia a fila |
| GitHub Actions | Repo público: minutos ilimitados em runner padrão; job até 6h; cron mínimo 5 min; schedule desativa após 60 dias sem atividade em repo público; cache 10 GB/repo | docs.github.com/actions/reference/limits | Timeout do job 30 min (workflow) + deadline interno de 22 min no código (`CURATOR_DEADLINE_MINUTES`): a rodada sempre termina por decisão própria com estado persistido; keep-alive já existia no workflow |
| GitHub REST (issue de alerta) | `GITHUB_TOKEN`: 1.000 req/hora por repositório | docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api | No máximo 1 issue por rodada, só para falha de verdade (adiamento não alerta), cooldown persistido de 6h por assinatura, timeout 15s, fallback para arquivo |
| GitHub Pages (deploy) | Site publicado ≤1 GB; banda soft 100 GB/mês; deploy com timeout de 10 min; soft 10 builds/hora não se aplica a workflow customizado | docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits | Deploy só quando há verbete novo (dispatch do curador); workflow preparado adiciona `paths-ignore` para commits só de estado e `timeout-minutes` |
| Git push (publicação/estado) | Corrida com outro commit ⇒ non-fast-forward; rede transitória | — | Retry com backoff+jitter re-sincronizando (fetch + rebase autostash) até 3 vezes |
| Webhook/Hermes (notificação) | Endpoint pode pendurar | — | Timeout 10s por tentativa; falha de notificação nunca bloqueia publicação |

## Mecanismos (src/utils/resiliencia.ts)

- **Ledger de uso persistido** em `taxonomia/.uso-externo.json`
  (escrita atômica tmp+rename, commitado junto com tracker/DLQ a cada
  candidato): contadores LLM/dia, Firecrawl/mês, embeddings/mês,
  circuit breakers, último uso por host/modelo, cooldown de alertas.
  Tentativa conta **antes** da chamada: processo morto no meio não
  zera o dia.
- **DeferredError** (adiamento adaptativo): não é falha, não conta
  para quarentena, não gera alerta, não avermelha o workflow.
  Escopo `global` (LLM/Firecrawl) encerra a rodada; escopo
  `candidato` (host) pula para o próximo do pool.
- **Fila que nunca bloqueia**: pool de candidatos = lote + 4
  (`CURATOR_CANDIDATE_POOL_EXTRA`); falha ou adiamento de um tenta o
  próximo até completar o lote ou esgotar o pool.
- **Circuit breaker persistido**: 3 falhas transitórias seguidas (ou
  Retry-After longo) abrem cooldown exponencial 30 min → 6h; a
  próxima rodada já nasce pulando o provedor fora.
- **Backoff com jitter cheio** respeitando Retry-After (header e o
  "retry in 1h28m19s" do Gemini); cota (429/402) nunca é retentada no
  mesmo provedor.
- **Timeout duro em toda chamada externa** (LLM 90s, Firecrawl 60s,
  embeddings API 30s, notificação 10s, issue 15s, ASR 600s).
- **Estado a cada passo**: DLQ/tracker/ledger com escrita atômica e
  commit de estado após cada candidato.

## Variáveis de ajuste (sem tocar em código)

`GRIMOAR_LLM_DAILY_BUDGET`, `OPENROUTER_DAILY_BUDGET`, `GROQ_DAILY_BUDGET`, `GRIMOAR_LLM_MIN_INTERVAL_MS`,
`GRIMOAR_LLM_TIMEOUT_MS`, `FIRECRAWL_MONTHLY_CREDIT_BUDGET`,
`FIRECRAWL_TIMEOUT_MS`, `EMBEDDING_API_MONTHLY_BUDGET`,
`GRIMOAR_BREAKER_THRESHOLD`, `GRIMOAR_ALERT_COOLDOWN_MS`,
`CURATOR_DEADLINE_MINUTES`, `CURATOR_CANDIDATE_POOL_EXTRA`,
`GRIMOAR_HOST_MIN_INTERVAL_MS`, `GRIMOAR_HOST_MAX_WAIT_MS`,
`LOCAL_EMBEDDING_LOAD_TIMEOUT_MS`, `GRIMOAR_USAGE_STATE_PATH`.

## Testes

`npm run test:resiliencia` simula limite atingido e prova a adaptação:
orçamento esgotado pula provedor sem gastar chamada, 429 abre cooldown
persistido e troca de modelo, Firecrawl segura antes do 402, host 429
adia sem contornar via reserva, auditor fora do ar não re-sintetiza,
adiamento não avermelha a rodada, alerta com cooldown.
