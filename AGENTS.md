# Arquitetura e Regras de Engenharia — Projeto Design Grimoar

## Stack Oficial
- **Infraestrutura:** Oracle Cloud Always Free (VM.Standard.A1.Flex ARM 4 OCPUs / 24GB RAM) via Docker Compose.
- **Orquestrador de Agentes:** DeepSeek Harness (`@deepseek-ai/dsh` / Cordis Framework).
- **Ingestão Web & Áudio:** Firecrawl (Self-hosted/MCP) + Microsoft VibeVoice ASR (0.5B).
- **Banco Vetorial:** PostgreSQL (`pgvector`) ou Oracle Autonomous DB 23ai.
- **Armazenamento Canônico (SSOT) & Front-end Oficial:** GitHub (`Design Grimoar`) + GitHub Pages (Site Estático Notion-like via Astro em `/docs`).
- **Notificações & Cron:** Hermes Agent (Nous Research).

## Regras Inegociáveis de Engenharia
1. **Separação Cognitivo vs. Determinístico:** Nunca use LLM para fazer scraping, cálculo de similaridade vetorial, validação de schema YAML ou operações Git. Use scripts TypeScript/Python estritos para as Etapas 1, 4 e 5.
2. **Isolamento de Agentes (Generator-Verifier):** A Etapa 2 (Síntese) e a Etapa 3 (Validação Acadêmica) devem usar prompts de sistema separados e chamadas de API independentes para evitar viés de confirmação.
3. **Segurança (Least Privilege):** O processo que consome dados externos via Firecrawl não pode conter variáveis de ambiente do GitHub (`GITHUB_TOKEN`) nem permissão de escrita direta no repositório.
4. **Validação de Schema (Hard Gate):** Todo verbete gerado deve passar por validação `Zod`/`Pydantic` antes do commit.
5. **Diretriz Estrita de Nomenclatura e Tradução:** Todos os termos técnicos, frameworks e conceitos da indústria devem ser mantidos obrigatoriamente em seu idioma original (inglês). A tradução para o Português do Brasil deve aparecer apenas uma vez, logo na descrição ou definição inicial, exclusivamente para fins de ilustração e contexto.
6. **Scraping Cuidadoso e Furtivo (Anti-WAF Rate Limiting):** A ingestão externa via Firecrawl deve operar em cadência conservadora de no máximo 2 a 3 verbetes por hora, aplicando atrasos aleatórios (jitter de 15 a 40 minutos) entre cada requisição para simular navegação humana e prevenir bloqueios por WAF/Cloudflare.
7. **Resiliência antes do limite (21/12/2026):** nenhuma dependência externa pode ser chamada sem orçamento interno com margem, timeout duro, circuit breaker persistido e reserva ou adiamento gracioso. Limite atingido nunca vira falha do candidato nem quarentena: o sistema usa menos (ritmo/lote/tentativas menores), troca de ferramenta ou adia para a próxima janela. Alerta só quando a adaptação esgota. Detalhe e fontes dos limites em `RESILIENCIA.md`; mecanismos em `src/utils/resiliencia.ts`.
