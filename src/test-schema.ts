import fs from 'node:fs';
import path from 'node:path';
import { validateVerbete, removerSubtituloDuplicadoSecao5 } from './schema.js';

const samplePath = path.resolve('taxonomia/template-verbete.md');
console.log(`Lendo verbete de teste: ${samplePath}`);

const content = fs.readFileSync(samplePath, 'utf-8');
const result = validateVerbete(content);

if (result.isValid) {
  console.log('✅ Validação do Verbete bem-sucedida!');
  console.log('Frontmatter parseado:', JSON.stringify(result.frontmatter, null, 2));
} else {
  console.error('❌ Falha na validação do verbete:');
  for (const err of result.errors) {
    console.error(` - ${err}`);
  }
  process.exit(1);
}

// Subtítulo duplicado da seção 5 deve ser removido deterministicamente
const dup = '# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes\n\n### Referências Cruzadas\n* [[Affordance]]\n\n### Fontes Bibliográficas\n';
const limpo = removerSubtituloDuplicadoSecao5(dup);
if (limpo.includes('### Referências Cruzadas') || !limpo.includes('### Fontes Bibliográficas')) {
  console.error('❌ removerSubtituloDuplicadoSecao5 falhou:', JSON.stringify(limpo));
  process.exit(1);
}
console.log('✅ Subtítulo duplicado da seção 5 removido corretamente.');
