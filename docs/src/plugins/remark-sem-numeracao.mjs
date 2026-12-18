// Remove a numeração ("1. ", "2. "…) dos títulos de seção (h1) na renderização.
// O markdown canônico mantém os números (estrutura validada pelo schema);
// a exibição no site é sem numeração, por decisão editorial.
export function remarkSemNumeracao() {
  return (tree) => {
    const visit = (node) => {
      if (node.type === 'heading' && node.depth === 1 && node.children?.length) {
        const first = node.children[0];
        if (first.type === 'text') {
          first.value = first.value.replace(/^\d+\.\s+/, '');
        }
      }
      for (const child of node.children ?? []) visit(child);
    };
    visit(tree);
  };
}
