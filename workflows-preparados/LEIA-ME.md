# Workflows preparados (aplicar manualmente)

O conector GitHub não tem permissão para editar `.github/workflows/`.
Arthur: copie os dois arquivos desta pasta para `.github/workflows/`
(mesmos nomes). O que muda em relação aos atuais:

1. `autonomous-curator.yml`
   - roda `npm test` antes da rodada do curador (teste vermelho =
     nada publica);
   - adiciona as envs `OPENROUTER_API_KEY`/`OPENROUTER_MODEL`
     (reserva externa; sem o secret, a cadeia é só Gemini).
2. `deploy.yml`
   - roda `npm ci && npm test` (raiz) antes de compilar/publicar o
     site no GitHub Pages.

Para a reserva OpenRouter funcionar, cadastre também o secret
`OPENROUTER_API_KEY` em Settings → Secrets and variables → Actions →
New repository secret. A chave nunca passa pelo chat.

Até você copiar, os workflows atuais seguem sem rodar testes.
