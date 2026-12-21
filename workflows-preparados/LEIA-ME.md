# Workflows preparados (aplicar manualmente)

O conector GitHub não tem permissão para editar `.github/workflows/`.
Para ativar a reserva externa OpenRouter no curador:

1. Copie `autonomous-curator.yml` desta pasta para
   `.github/workflows/autonomous-curator.yml` (só adiciona duas linhas
   de env: `OPENROUTER_API_KEY` e `OPENROUTER_MODEL`).
2. Cadastre o secret `OPENROUTER_API_KEY` em
   Settings → Secrets and variables → Actions → New repository secret.

Sem o secret, a cadeia funciona exatamente como antes (só Gemini).
