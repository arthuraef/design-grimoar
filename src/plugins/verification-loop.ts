import { SynthesizerService, SynthesizerInput, CorrectionFeedback } from './plugin-synthesizer/synthesizer.js';
import { AcademicValidatorService, AcademicAuditResult } from './plugin-academic-validator/validator.js';
import { validateVerbete, VerbeteFrontmatter, ValidationResult } from '../schema.js';
import { SemanticIntegrityGate, SemanticIntegrityResult } from './semantic-integrity-gate.js';
import { isDeferredError } from '../utils/resiliencia.js';
import { isTransientInfraError } from '../utils/dead-letter-queue.js';
import { isFixtureUrl, titleMatchesCandidate } from '../utils/publicacao.js';

export interface LoopAttemptRecord {
  attempt: number;
  draftMarkdown: string;
  auditResult?: AcademicAuditResult;
  zodResult?: ValidationResult;
  integrityResult?: SemanticIntegrityResult;
  passed: boolean;
  failureReason?: string;
}

export interface VerificationLoopResult {
  success: boolean;
  attemptsUsed: number;
  finalMarkdown: string;
  frontmatter: VerbeteFrontmatter;
  auditResult: AcademicAuditResult;
  integrityResult?: SemanticIntegrityResult;
  history: LoopAttemptRecord[];
}

export interface VerificationLoopOptions {
  maxAttempts?: number;
  synthesizer?: SynthesizerService;
  validator?: AcademicValidatorService;
  integrityGate?: SemanticIntegrityGate;
}

export const DEFAULT_MAX_ATTEMPTS = 3;

/**
 * Controlador do Loop de Verificação (Lexicógrafo -> Auditor Acadêmico -> Zod Schema -> Semantic Integrity Gate)
 * 
 * Regra Inegociável 2: Isolamento Generator-Verifier.
 * Regra Inegociável 4: Hard Gate Zod determinístico.
 * Objetivo 4: Semantic Integrity Gate determinístico anti-contaminação.
 * Limite estrito de 3 tentativas antes de rejeição definitiva.
 */
export class VerificationLoopController {
  private synthesizer: SynthesizerService;
  private validator: AcademicValidatorService;
  private integrityGate: SemanticIntegrityGate;
  private maxAttempts: number;

  constructor(options: VerificationLoopOptions = {}) {
    this.synthesizer = options.synthesizer || new SynthesizerService();
    this.validator = options.validator || new AcademicValidatorService();
    this.integrityGate = options.integrityGate || new SemanticIntegrityGate();
    this.maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  }

  /** Adaptação de ritmo: perto do orçamento de LLM, menos tentativas. */
  setMaxAttempts(n: number): void {
    this.maxAttempts = Math.max(1, n);
  }

  /**
   * Executa o loop de refinamento e verificação
   */
  async runLoop(input: SynthesizerInput): Promise<VerificationLoopResult> {
    const history: LoopAttemptRecord[] = [];
    let feedback: CorrectionFeedback | undefined = undefined;

    console.log(`\n🔄 [Loop de Verificação]: Iniciando ciclo (Máximo de ${this.maxAttempts} tentativas)...`);

    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      console.log(`\n--- 🔁 TENTATIVA ${attempt} DE ${this.maxAttempts} ---`);

      // 1. GERAÇÃO: Lexicógrafo-Chefe sintetiza o verbete (com feedback da tentativa anterior se houver)
      const draftMarkdown = await this.synthesizer.synthesize(input, feedback);

      // 2. VERIFICAÇÃO 1: Auditoria Científica e Acadêmica (Agente Verificador Independente)
      let auditResult: AcademicAuditResult;
      try {
        auditResult = await this.validator.validate(draftMarkdown, input.sourceContent, input.expectedTitle);
      } catch (err: any) {
        // Auditor fora do ar / cota / adiamento adaptativo NÃO é defeito
        // do rascunho: re-sintetizar queimaria outra chamada do
        // lexicógrafo à toa. Propaga e o candidato volta à fila.
        if (isDeferredError(err) || isTransientInfraError(String(err.message || err))) {
          throw err;
        }
        const failureReason = `Erro ao executar auditoria: ${err.message}`;
        console.warn(`❌ [Tentativa ${attempt}]: ${failureReason}`);

        history.push({
          attempt,
          draftMarkdown,
          passed: false,
          failureReason,
        });

        if (attempt < this.maxAttempts) {
          console.log(`⚠️ [Loop]: Reenviando automaticamente para o Lexicógrafo com feedback técnico...`);
          feedback = {
            attempt: attempt + 1,
            auditorCritique: `O Auditor encontrou um erro técnico ao processar o rascunho anterior: ${err.message}. Reformule o documento de forma limpa com markdown padronizado.`,
            previousDraft: draftMarkdown,
          };
          continue;
        } else {
          throw new Error(
            `[Loop de Verificação Esgotado]: Falha técnica no Auditor Acadêmico após ${this.maxAttempts} tentativas.\nÚltimo erro: ${err.message}`
          );
        }
      }

      if (auditResult.status !== 'APPROVED') {
        const failureReason = `Reprovado pelo Auditor Acadêmico: ${auditResult.critique || 'Falta de ancoragem teórica ou escopo inválido'}`;
        console.warn(`❌ [Tentativa ${attempt}]: ${failureReason}`);

        history.push({
          attempt,
          draftMarkdown,
          auditResult,
          passed: false,
          failureReason,
        });

        if (attempt < this.maxAttempts) {
          console.log(`⚠️ [Loop]: Reenviando automaticamente para o Lexicógrafo com feedback do Auditor...`);
          feedback = {
            attempt: attempt + 1,
            auditorCritique: auditResult.critique || 'Ancore o texto na literatura científica comprovada (Norman, Nielsen, Sweller).',
            previousDraft: draftMarkdown,
          };
          continue;
        } else {
          throw new Error(
            `[Loop de Verificação Esgotado]: O verbete foi reprovado pelo Auditor Acadêmico após ${this.maxAttempts} tentativas.\nÚltima crítica: ${auditResult.critique}`
          );
        }
      }

      console.log(`✅ [Tentativa ${attempt}]: Aprovado pelo Auditor Acadêmico! Âncoras:`, auditResult.academic_anchor_added);

      // 3. VERIFICAÇÃO 2: Linter Determinístico Hard Gate (Zod Schema)
      console.log(`🔍 [Tentativa ${attempt}]: Submetendo ao linter determinístico schema.ts (Zod)...`);
      const zodResult = validateVerbete(draftMarkdown);

      if (!zodResult.isValid || !zodResult.frontmatter) {
        const failureReason = `Erro de formatação/schema (Zod): ${zodResult.errors.join('; ')}`;
        console.warn(`❌ [Tentativa ${attempt}]: ${failureReason}`);

        history.push({
          attempt,
          draftMarkdown,
          auditResult,
          zodResult,
          passed: false,
          failureReason,
        });

        if (attempt < this.maxAttempts) {
          console.log(`⚠️ [Loop]: Reenviando automaticamente para o Lexicógrafo com erros de formatação do Zod...`);
          feedback = {
            attempt: attempt + 1,
            zodErrors: zodResult.errors,
            previousDraft: draftMarkdown,
          };
          continue;
        } else {
          throw new Error(
            `[Loop de Verificação Esgotado]: Falha no Hard Gate do Zod após ${this.maxAttempts} tentativas.\nErros: ${zodResult.errors.join('\n')}`
          );
        }
      }

      console.log(`✅ [Tentativa ${attempt}]: Aprovado pelo linter Zod e todas as 5 seções obrigatórias presentes!`);

      // VERIFICAÇÃO 2.5: travas determinísticas (23/12/2026) — título
      // divergente do candidato e fonte de fixture nunca publicam.
      const guardErrors: string[] = [];
      if (input.expectedTitle && !titleMatchesCandidate(zodResult.frontmatter.title, input.expectedTitle)) {
        guardErrors.push(`Título gerado "${zodResult.frontmatter.title}" diverge do candidato da fila "${input.expectedTitle}". O verbete deve ser sobre "${input.expectedTitle}", com esse título exato.`);
      }
      if (input.sourceUrl && isFixtureUrl(input.sourceUrl)) {
        guardErrors.push(`Fonte de fixture bloqueada: ${input.sourceUrl}`);
      }
      for (const s of zodResult.frontmatter.sources ?? []) {
        if (isFixtureUrl(s.url)) guardErrors.push(`Fonte de fixture no frontmatter bloqueada: ${s.url}. Deixe sources vazio; o código grava a fonte ingerida.`);
      }
      if (guardErrors.length) {
        const failureReason = `[Trava de publicação]: ${guardErrors.join('; ')}`;
        console.warn(`❌ [Tentativa ${attempt}]: ${failureReason}`);
        history.push({ attempt, draftMarkdown, auditResult, zodResult, passed: false, failureReason });
        if (attempt < this.maxAttempts) {
          feedback = { attempt: attempt + 1, zodErrors: guardErrors, previousDraft: draftMarkdown };
          continue;
        }
        throw new Error(`[Loop de Verificação Esgotado]: ${failureReason}`);
      }

      // 4. VERIFICAÇÃO 3: Semantic Integrity Gate (Objetivo 4)
      console.log(`🛡️ [Tentativa ${attempt}]: Submetendo ao Semantic Integrity Gate...`);
      const integrityResult = this.integrityGate.evaluate(zodResult.frontmatter, draftMarkdown);

      if (!integrityResult.passed) {
        const failureReason = `[Inconsistência Semântica]: ${integrityResult.criticalInconsistencies.join('; ')}`;
        console.warn(`❌ [Tentativa ${attempt}]: ${failureReason}`);

        history.push({
          attempt,
          draftMarkdown,
          auditResult,
          zodResult,
          integrityResult,
          passed: false,
          failureReason,
        });

        if (attempt < this.maxAttempts) {
          console.log(`⚠️ [Loop]: Reenviando automaticamente para o Lexicógrafo com feedback do Semantic Integrity Gate...`);
          feedback = {
            attempt: attempt + 1,
            zodErrors: integrityResult.criticalInconsistencies,
            previousDraft: draftMarkdown,
          };
          continue;
        } else {
          throw new Error(
            `[Loop de Verificação Esgotado]: Reprovado pelo Semantic Integrity Gate após ${this.maxAttempts} tentativas.\nInconsistências:\n* ${integrityResult.criticalInconsistencies.join('\n* ')}`
          );
        }
      }

      console.log(`✅ [Tentativa ${attempt}]: Aprovado pelo Semantic Integrity Gate (Score: ${integrityResult.score}/100)!`);

      // 5. SUCESSO COMPLETO: Consolidar Metadados no Frontmatter Canônico
      const updatedFrontmatter: VerbeteFrontmatter = {
        ...zodResult.frontmatter,
        status: 'canonical',
        audit: {
          status: 'APPROVED',
          auditor: 'llm-auditor-v1',
          audited_at: new Date().toISOString(),
          academic_anchor_added: auditResult.academic_anchor_added,
          claims_audited: auditResult.claims_audited,
          notes: `Aprovado pelo Auditor e Semantic Integrity Gate (Tentativa ${attempt}/${this.maxAttempts})`,
        },
      };

      history.push({
        attempt,
        draftMarkdown,
        auditResult,
        zodResult,
        integrityResult,
        passed: true,
      });

      console.log(`🎉 [Loop de Verificação]: Verbete validado com sucesso na tentativa ${attempt}!`);

      return {
        success: true,
        attemptsUsed: attempt,
        finalMarkdown: draftMarkdown,
        frontmatter: updatedFrontmatter,
        auditResult,
        integrityResult,
        history,
      };
    }

    throw new Error(`[Loop de Verificação]: Limite de ${this.maxAttempts} tentativas atingido sem aprovação.`);
  }
}
