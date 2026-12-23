import fs from 'node:fs';

export interface BatchCandidateOutcome {
  conceptName: string;
  url: string;
  sourceId: string;
  success: boolean;
  stage?: number;
  errors: string[];
  commitHash?: string;
  dlqAttempts?: number;
  quarantined?: boolean;
  /** Adiamento adaptativo (orçamento/cooldown/Retry-After): não é falha. */
  deferred?: boolean;
}

export interface BatchStatePersistence {
  committed: boolean;
  pushed: boolean;
  commitHash?: string;
  error?: string;
}

/**
 * Verdadeiro quando havia candidatos, nenhum foi publicado E nenhum
 * foi apenas adiado pela adaptação (orçamento/cooldown). Adiamento é
 * o sistema funcionando: rodada verde, candidato volta na próxima
 * janela. Falha de verdade em todos: exit != 0, workflow vermelho.
 */
export function allCandidatesFailed(outcomes: BatchCandidateOutcome[]): boolean {
  return outcomes.length > 0 && outcomes.every((o) => !o.success && !o.deferred);
}

function escapeTableCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function codeBlock(text: string): string {
  // Evita que o erro feche a cerca de código prematuramente
  const safe = text.replace(/```/g, "'''");
  return '```text\n' + safe + '\n```';
}

/**
 * Resumo legível da rodada diária da redação, pensado para o
 * $GITHUB_STEP_SUMMARY: candidato, resultado e erro completo de
 * cada falha, sem precisar abrir o log da execução.
 */
export function formatBatchSummary(
  outcomes: BatchCandidateOutcome[],
  persistence: BatchStatePersistence
): string {
  const lines: string[] = [];
  lines.push('## Redação Grimoar — resumo da rodada diária');
  lines.push('');

  if (outcomes.length === 0) {
    lines.push('Nenhum item de pauta pronto nesta rodada (aguardando pergunta/fontes/nota do curador ou teto de PRs).');
  } else {
    lines.push('| Candidato | Fonte | Resultado | Detalhe |');
    lines.push('| --- | --- | --- | --- |');
    for (const o of outcomes) {
      const result = o.success ? '✅ publicado' : o.deferred ? '⏸️ adiado (adaptação)' : '❌ falhou';
      const detail = o.success
        ? o.commitHash
          ? `commit \`${o.commitHash.slice(0, 7)}\``
          : 'publicado'
        : [
            o.deferred ? 'volta à fila sem quarentena' : o.stage ? `etapa ${o.stage}` : 'exceção',
            o.dlqAttempts ? `falha ${o.dlqAttempts}/2 na DLQ` : undefined,
            o.quarantined ? 'quarentena ativada' : undefined,
          ]
            .filter(Boolean)
            .join(' · ');
      lines.push(
        `| ${escapeTableCell(o.conceptName)} | ${escapeTableCell(o.sourceId)} | ${result} | ${escapeTableCell(detail)} |`
      );
    }

    const failures = outcomes.filter((o) => !o.success);
    if (failures.length > 0) {
      lines.push('');
      lines.push('### Erros');
      for (const o of failures) {
        lines.push('');
        lines.push(`**${o.conceptName}** — ${o.url}${o.stage ? ` (etapa ${o.stage})` : ''}`);
        lines.push('');
        lines.push(codeBlock(o.errors.length > 0 ? o.errors.join('\n') : 'Erro não especificado'));
      }
    }
  }

  lines.push('');
  lines.push('### Estado da fila (tracker/DLQ)');
  lines.push('');
  if (persistence.error) {
    lines.push(`⚠️ Falha ao persistir o estado: ${persistence.error}`);
  } else if (persistence.committed) {
    lines.push(
      `Estado commitado${persistence.commitHash ? ` (\`${persistence.commitHash.slice(0, 7)}\`)` : ''}` +
        (persistence.pushed ? ' e enviado (push) para a main.' : ', mas o push não foi confirmado.')
    );
  } else {
    lines.push('Sem mudanças de estado nesta rodada; nenhum commit de estado foi feito.');
  }
  lines.push('');

  return lines.join('\n');
}

/**
 * Acrescenta o resumo ao $GITHUB_STEP_SUMMARY quando rodando no
 * GitHub Actions. Fora do CI é um no-op silencioso.
 */
export function writeGithubStepSummary(markdown: string): void {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;
  try {
    fs.appendFileSync(summaryPath, markdown + '\n', 'utf-8');
  } catch (err: any) {
    console.warn(`[Curator Batch]: Não foi possível escrever o resumo da execução: ${err.message}`);
  }
}
