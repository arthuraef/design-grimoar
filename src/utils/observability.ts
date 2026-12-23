import fs from 'node:fs';
import path from 'node:path';
import { loadFila, filaSummary } from './fila.js';
import { loadPauta, selectNextPautaItem } from './pauta.js';
import { ConceptLock } from './concept-lock.js';
import { getLlmSwitchLog } from './llm-chain.js';
import type { BatchCandidateOutcome } from './batch-report.js';
import { fetchWithTimeout, getUsageLedger, pacificDayKey, monthKey } from './resiliencia.js';

/**
 * Observabilidade (Fase 5): relatório de saúde versionado, alerta de falha
 * (issue automática quando houver permissão; senão arquivo no repo) e
 * reposição assistida quando um domínio esgota. Degrada com log claro,
 * nunca quebra a rodada.
 */

export function generateHealthReport(outcomes: BatchCandidateOutcome[] = []): string {
  const fila = loadFila();
  const lock = new ConceptLock();
  const lines: string[] = [
    '# Design Grimoar — Relatório de Saúde do Curador',
    '',
    `Gerado em ${new Date().toISOString()} pela rodada do curador.`,
    '',
    `Verbetes únicos publicados: **${lock.size}**`,
    '',
  ];
  const pauta = loadPauta();
  if (pauta) {
    const selecao = selectNextPautaItem(pauta);
    lines.push('## Pauta editorial (entrada humana)', '');
    lines.push(`Próximo item pronto: **${selecao.item?.conceito || 'nenhum — rodada diária aguarda pauta pronta (pergunta + fontes + nota do curador)'}**`);
    for (const item of pauta.itens) {
      lines.push(`- ${item.conceito}: ${item.status}`);
    }
    lines.push('');
  }
  if (fila) {
    lines.push('## Banco de sugestões (fila.json, seleção automática desligada)', '', '| Domínio | Total | Concluídos | Pendentes | Fonte pendente |', '|---|---:|---:|---:|---:|');
    for (const row of filaSummary(fila)) {
      lines.push(`| ${row.dominio} | ${row.total} | ${row.concluidos} | ${row.pendentes} | ${row.fontePendente} |`);
    }
    lines.push('');
  }
  const dlqPath = path.resolve('taxonomia/.failed-urls.json');
  if (fs.existsSync(dlqPath)) {
    try {
      const dlq = JSON.parse(fs.readFileSync(dlqPath, 'utf-8'));
      const entries = Object.values<any>(dlq.failedUrls || {});
      lines.push('', `## Quarentena (DLQ): ${entries.filter((e) => e.quarantined).length} quarentenado(s), ${entries.length} com falha registrada`);
      for (const e of entries) lines.push(`- ${e.url} — ${e.attempts} tentativa(s)${e.quarantined ? ' (quarentena)' : ''}: ${String(e.lastError).slice(0, 200)}`);
    } catch { /* relatório segue sem DLQ */ }
  }
  if (outcomes.length) {
    lines.push('', '## Última rodada', '');
    for (const o of outcomes) {
      lines.push(`- ${o.success ? '✅' : '❌'} ${o.conceptName} (${o.url})${o.success ? '' : `: ${(o.errors || []).join('; ').slice(0, 300)}`}`);
    }
  }
  try {
    const ledger = getUsageLedger();
    const snap = ledger.snapshot();
    const today = snap.llmCallsByDay[pacificDayKey()] || {};
    const firecrawl = ledger.checkFirecrawlBudget();
    lines.push('', '## Uso externo e adaptação (orçamentos internos)', '');
    const llmEntries = Object.entries(today);
    if (llmEntries.length) {
      for (const [key, used] of llmEntries) lines.push(`- LLM ${key}: ${used} chamada(s) hoje (dia do Pacífico)`);
    } else {
      lines.push('- LLM: nenhuma chamada hoje');
    }
    lines.push(`- Firecrawl: ${firecrawl.used}/${firecrawl.budget} créditos do orçamento interno mensal`);
    const openBreakers = Object.entries(snap.breakers).filter(([, b]) => b.openUntil && Date.parse(b.openUntil) > Date.now());
    if (openBreakers.length) {
      for (const [key, b] of openBreakers) lines.push(`- 🔌 Circuit breaker aberto: ${key} até ${b.openUntil} (${b.lastError || ''})`);
    } else {
      lines.push('- Circuit breakers: nenhum aberto');
    }
    void monthKey;
  } catch { /* relatório segue sem uso externo */ }
  const switches = getLlmSwitchLog();
  if (switches.length) {
    lines.push('', '## Trocas de provedor LLM', '');
    for (const s of switches) lines.push(`- ${s.at} ${s.role}: ${s.from} → ${s.to} (${s.reason.slice(0, 160)})`);
  }
  lines.push('');
  return lines.join('\n');
}

export function writeHealthReport(outcomes: BatchCandidateOutcome[] = []): void {
  try {
    fs.writeFileSync(path.resolve('taxonomia/RELATORIO-SAUDE.md'), generateHealthReport(outcomes), 'utf-8');
  } catch (err: any) {
    console.warn(`[Observabilidade]: Não foi possível gravar o relatório de saúde: ${err.message}`);
  }
}

/** Alerta de falha: issue no GitHub se houver token/permissão; senão arquivo versionado. */
export async function raiseFailureAlert(outcomes: BatchCandidateOutcome[]): Promise<void> {
  // Só falhas de verdade: adiamento adaptativo (deferred) não alerta —
  // o sistema se adaptou, não há nada para o Arthur fazer.
  const failures = outcomes.filter((o) => !o.success && !o.deferred);
  if (!failures.length) return;
  // Cooldown persistido por assinatura: a mesma falha não vira issue
  // repetida a cada rodada diária (limite da API do GitHub com
  // GITHUB_TOKEN é 1.000 req/h por repo; o problema aqui é ruído).
  const fingerprint = failures.map((f) => f.conceptName).sort().join('|');
  const ledger = getUsageLedger();
  const cooldownMs = parseInt(process.env.GRIMOAR_ALERT_COOLDOWN_MS || String(6 * 3600_000), 10);
  if (ledger.alertInCooldown(fingerprint, cooldownMs)) {
    console.log(`[Observabilidade]: Alerta repetido em cooldown (${fingerprint}); não criando nova issue.`);
    return;
  }
  ledger.recordAlert(fingerprint);
  const title = `[Curador] Falha na rodada: ${failures.map((f) => f.conceptName).join(', ')}`;
  const body = [
    'A rodada diária da redação falhou para:',
    '',
    ...failures.map((f) => `- **${f.conceptName}** (${f.url}): ${(f.errors || []).join('; ')}`),
    '',
    'Detalhes no resumo da execução do GitHub Actions e em `taxonomia/RELATORIO-SAUDE.md`.',
  ].join('\n');

  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO || 'arthuraef/design-grimoar';
  if (token) {
    try {
      const response = await fetchWithTimeout(fetch, `https://api.github.com/repos/${repo}/issues`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body, labels: ['curador'] }),
      }, 15000);
      if (response.ok) {
        console.log('[Observabilidade]: Issue de alerta criada no GitHub.');
        return;
      }
      console.warn(`[Observabilidade]: Sem permissão para criar issue (HTTP ${response.status}); gravando alerta em arquivo. Para ativar issues, o workflow precisa de permissions.issues: write.`);
    } catch (err: any) {
      console.warn(`[Observabilidade]: Falha ao criar issue (${err.message}); gravando alerta em arquivo.`);
    }
  }
  try {
    const alertPath = path.resolve('taxonomia/.alertas.md');
    const previous = fs.existsSync(alertPath) ? fs.readFileSync(alertPath, 'utf-8') : '# Alertas do Curador\n';
    fs.writeFileSync(alertPath, `${previous}\n## ${new Date().toISOString()} — ${title}\n\n${body}\n`, 'utf-8');
    console.log('[Observabilidade]: Alerta gravado em taxonomia/.alertas.md.');
  } catch (err: any) {
    console.warn(`[Observabilidade]: Não foi possível gravar o alerta: ${err.message}`);
  }
}
