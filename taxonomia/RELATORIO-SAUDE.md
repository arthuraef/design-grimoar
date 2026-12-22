# Design Grimoar — Relatório de Saúde do Curador

Gerado em 2026-12-22T16:18:50.641Z pela rodada do curador.

Verbetes únicos publicados: **20**

## Fila editorial por domínio

| Domínio | Total | Concluídos | Pendentes | Fonte pendente |
|---|---:|---:|---:|---:|
| 01-psicologia-cognitiva | 8 | 6 | 2 | 0 |
| 02-ux-interaction-design | 7 | 1 | 6 | 0 |
| 03-ui-visual-design | 4 | 4 | 0 | 0 |
| 04-design-systems | 4 | 1 | 3 | 0 |
| 05-product-design-strategy | 7 | 0 | 5 | 2 |
| 06-designops-engineering | 2 | 1 | 1 | 0 |
| 07-ia-e-design | 20 | 1 | 8 | 11 |

Próximo candidato: **Ethical Design & Dark Patterns** (05-product-design-strategy)

## Reposição assistida

Domínios esgotados aguardando novos candidatos aprovados pelo Arthur: 03-ui-visual-design.

## Quarentena (DLQ): 2 quarentenado(s), 5 com falha registrada
- https://lawsofux.com/millers-law/ — 1 tentativa(s): [Firecrawl MCP] Falha ao raspar https://lawsofux.com/millers-law/ (HTTP 410): {"success":false,"code":"ENDPOINT_REMOVED","error":"/v1/scrape is deprecated. Use /v2/scrape instead. See https://docs.fir
- https://lawsofux.com/von-restorff-effect/#Von Restorff Effect — 1 tentativa(s): [Loop de Verificação Esgotado]: Falha no Hard Gate do Zod após 3 tentativas.
Erros: [Frontmatter.academic_anchors] Required
- https://developer.apple.com/design/human-interface-guidelines/feedback#Feedback & Haptics — 2 tentativa(s) (quarentena): [Lexicógrafo API Error HTTP 503 via lexicographer-principal/gemini-3.5-flash]: [{
  "error": {
    "code": 503,
    "message": "This model is currently experiencing high demand. Spikes in demand are u
- https://uxpodcast.com/310-ethical-design/#Ethical Design & Dark Patterns — 2 tentativa(s) (quarentena): [VibeVoice ASR]: Falha na transcrição do áudio em produção: Command failed: python3 /home/runner/work/design-grimoar/design-grimoar/scripts/vibevoice_transcribe.py https://uxpodcast.com/310-ethical-de
- https://designsystemsrepo.com/design-system-maturity-model/#Design System Maturity Model — 0 tentativa(s): timeout de 90000ms ao chamar generativelanguage.googleapis.com (fetch abortado)

## Última rodada

- ❌ Ethical Design & Dark Patterns (https://uxpodcast.com/310-ethical-design/): [VibeVoice ASR]: Falha na transcrição do áudio em produção: Command failed: python3 /home/runner/work/design-grimoar/design-grimoar/scripts/vibevoice_transcribe.py https://uxpodcast.com/310-ethical-design/
{"status": "error", "message": "Nenhum motor de ASR dispon\u00edvel em produ\u00e7\u00e3o. Con
- ❌ Design System Maturity Model (https://designsystemsrepo.com/design-system-maturity-model/): timeout de 90000ms ao chamar generativelanguage.googleapis.com (fetch abortado)
- ✅ Large Language Models (LLMs) (https://www.interaction-design.org/literature/topics/artificial-intelligence)

## Uso externo e adaptação (orçamentos internos)

- LLM generativelanguage.googleapis.com/gemini-3.5-flash: 9 chamada(s) hoje (dia do Pacífico)
- LLM generativelanguage.googleapis.com/gemini-3.5-flash-lite: 9 chamada(s) hoje (dia do Pacífico)
- Firecrawl: 4/700 créditos do orçamento interno mensal
- Circuit breakers: nenhum aberto

## Trocas de provedor LLM

- 2026-12-22T16:15:07.477Z Auditor Acadêmico: academic_auditor-principal/gemini-3.5-flash-lite → academic_auditor-modelo-reserva/gemini-3.5-flash ([Auditor Acadêmico API Error HTTP 503 via academic_auditor-principal/gemini-3.5-flash-lite]: [{
  "error": {
    "code": 503,
    "message": "This model is curr)
- 2026-12-22T16:18:21.973Z Lexicógrafo: lexicographer-principal/gemini-3.5-flash → lexicographer-modelo-reserva/gemini-3.5-flash-lite (timeout de 90000ms ao chamar generativelanguage.googleapis.com (fetch abortado))
