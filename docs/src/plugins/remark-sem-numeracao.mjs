// Limpeza editorial dos títulos de seção (h1) na renderização:
// - remove a numeração ("1. ", "2. "…)
// - remove o parêntese técnico "([[WikiLinks]])" do título da seção 5,
//   que senão vira um link pendente para um conceito inexistente.
// O markdown canônico permanece intacto (estrutura validada pelo schema).
// Deve rodar ANTES do remarkWikiLinks.
export function remarkSemNumeracao() {
  return (tree) => {
    const visit = (node) => {
      if (node.type === 'heading' && node.depth === 1 && node.children?.length) {
        for (const child of node.children) {
          if (child.type === 'text') {
            child.value = child.value
              .replace(/^\d+\.\s+/, '')
              .replace(/\s*\(\[\[WikiLinks\]\]\)/g, '');
          }
        }
      }
      for (const child of node.children ?? []) visit(child);
    };
    visit(tree);
  };
}
