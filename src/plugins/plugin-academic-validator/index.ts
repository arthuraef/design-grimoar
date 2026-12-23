import { Context } from '@deepseek-ai/cordis';
import { AcademicValidatorService, AcademicValidatorConfig, VerificacaoLlmResult } from './validator.js';
import { PautaItem } from '../../utils/pauta.js';
import { Afirmacao } from '../../stages/stage1b-afirmacoes.js';

export class AcademicValidatorPlugin {
  public service: AcademicValidatorService;

  constructor(public ctx: Context, public config: AcademicValidatorConfig = {}) {
    this.service = new AcademicValidatorService(config);
    console.log('🔌 [Plugin Verificador]: 2º LLM verificador registrado no Cordis (só aprova/reprova).');
  }

  async validate(input: { item: PautaItem; afirmacoes: Afirmacao[]; rascunhoMarkdown: string }): Promise<VerificacaoLlmResult> {
    return this.service.validate(input);
  }
}

export default function apply(ctx: Context, config: AcademicValidatorConfig = {}) {
  const plugin = new AcademicValidatorPlugin(ctx, config);

  try {
    ctx.reflect.provide('academicValidator', plugin);
  } catch {
    // Ignora se já estiver provido
  }

  Object.defineProperty(ctx.root, 'academicValidator', {
    value: plugin,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(ctx, 'academicValidator', {
    value: plugin,
    writable: true,
    configurable: true,
  });

  return plugin;
}

export * from './validator.js';
