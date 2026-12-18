---
title: "Miller's Law"
slug: "millers-law"
id: "millers-law-01-01"
domain: "01-psicologia-cognitiva"
subdomain: "processamento-de-informacao"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Princípio da psicologia cognitiva que estabelece que a capacidade limite de processamento da memória de trabalho humana é de aproximadamente 7 (mais ou menos 2) unidades de informação."
tags:
  - "psicologia-cognitiva"
  - "memoria-de-trabalho"
  - "chunking"
  - "usabilidade"
aliases:
  - "Lei de Miller"
  - "The Magical Number Seven, Plus or Minus Two"
academic_anchors:
  - "Miller, G. A. (1956) - The Magical Number Seven, Plus or Minus Two: Some Limits on Our Capacity for Processing Information"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added: []
sources:
  - title: "Miller's Law - Laws of UX"
    url: "https://lawsofux.com/millers-law/"
    type: "article"
    accessed_at: "2026-11-06"
  - title: "The Magical Mystery Four: How is Working Memory Capacity Limited, and Why?"
    url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC2864034/"
    type: "paper"
    accessed_at: "2026-11-06"
cross_references:
  - "[[Chunking]]"
  - "[[CognitiveLoad]]"
  - "[[HicksLaw]]"
---

# 1. Definição Canônica

A **Miller's Law** (Lei de Miller) é um modelo empírico da psicologia cognitiva postulado por George A. Miller em 1956. O princípio dita que um indivíduo médio consegue reter, na *working memory* (memória de trabalho), apenas $7 \pm 2$ unidades discretas de informação (denominadas *chunks*) simultaneamente. 

No contexto de design de interfaces e arquitetura de informação, o conceito descreve o gargalo do *information processing* (processamento de informação) humano sob carga imediata. No entanto, o princípio é frequentemente mal interpretado: a lei não estipula uma regra rígida para limitar menus ou elementos visuais a no máximo sete itens, mas sim fundamenta a necessidade de agrupamento estruturado para maximizar a assimilação de dados.

# 2. Fundamentação Teórica e Cognitiva

A gênese do conceito baseia-se na aplicação da *information theory* (teoria da informação) aos processos de julgamento absoluto e alcance da memória imediata. Miller observou que a mente humana comporta-se como um canal de comunicação com uma *channel capacity* (capacidade do canal) finita. À medida que o volume de *bits* de informação transmitidos aumenta, a precisão do processamento atinge um patamar crítico, resultando em sobrecarga e degradação do julgamento.

Para contornar o limite do canal, o sistema cognitivo realiza a operação de *chunking* (agrupamento). Um *chunk* consiste na organização de dados isolados em unidades conceituais mais complexas ancoradas no conhecimento prévio do usuário. Por exemplo, a sequência de dígitos `19842026` exige oito espaços de armazenamento individual, mas se processada como dois *chunks* temporais (`1984` e `2026`), consome substancialmente menos capacidade na *working memory*.

Pesquisas contemporâneas, como os estudos de Nelson Cowan sobre retenção imediata, refinam a tese de Miller, sugerindo que a capacidade estrita da *working memory* em cenários isentos de repetição ativa é ainda menor, situando-se em cerca de $4 \pm 1$ *chunks*.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas Recomendadas
- **Estruturação por Chunking**: Organize blocos contínuos de dados (ex.: números de cartão de crédito, telefones, código de barras) em subgrupos visuais com demarcadores físicos ou espaçamento (*white space*).
- **Hierarquização de Formulários Extensos**: Quebre fluxos complexos em etapas lógicas (*steppers*) usando *progressive disclosure* (revelação progressiva) para manter a carga cognitiva dentro dos limites toleráveis.
- **Minimização do Esforço de Erradição**: Prefira o reconhecimento à duplicação de esforço de memória, exibindo contextualmente informações de apoio em vez de exigir que o usuário retenha parâmetros de telas anteriores.

### Anti-padrões Gravemente Problemáticos
- **O Mito dos Sete Itens de Menu**: Truncar menus de navegação, barramentos laterais ou opções de *dropdown* para exatamente sete itens sob a premissa incorreta de seguir a Miller's Law. O escaneamento visual em telas não exige que o usuário mantenha todas as opções gravadas na memória simultaneamente.
- **Superfície Informativa Não Fragmentada**: Apresentar sequências extensas de caracteres sem espaçamento visual ou agrupamento categórico, forçando o usuário a processar dados caractere por caractere.

# 4. Métricas e Impacto em Produto

A correta aplicação da Miller's Law afeta métricas cruciais de *usability* (usabilidade) e desempenho de produto:

- **Task Completion Rate (Taxa de Conclusão de Tarefas)**: Aumenta substancialmente à medida que formulários e painéis reduzem o estresse de retenção temporária.
- **Error Rate (Taxa de Erros)**: Minimização de falhas de digitação ou divergências de dados em entradas que utilizam mascaramento e *chunking* visual automatizado.
- **Time-on-Task (Tempo na Tarefa)**: Redução no tempo de leitura e varredura quando a informação é apresentada em agrupamentos de alta semântica.
- **Form Abandonment Rate (Taxa de Abandono de Formulários)**: Queda no abandono de fluxos de *checkout* ou cadastro ao dividir múltiplos campos em etapas cognitivas menores.

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
- [[Chunking]]
- [[CognitiveLoad]]
- [[HicksLaw]]

### Fontes Primárias e Secundárias
- **MILLER, George A.** *The Magical Number Seven, Plus or Minus Two: Some Limits on Our Capacity for Processing Information*. The Psychological Review, vol. 63, pp. 81-97, 1956.
- **COWAN, Nelson.** *The Magical Mystery Four: How is Working Memory Capacity Limited, and Why?*. Current Directions in Psychological Science, 2010.
- **YABLONSKI, Jon.** *Laws of UX: Using Psychology to Design Better Products & Services*. O'Reilly Media, 2020.