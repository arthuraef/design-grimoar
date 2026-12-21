---
title: "Spatial Layout"
slug: "spatial-layout"
id: "spatial-layout-02-01"
domain: "02-ux-interaction-design"
subdomain: "spatial-computing"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Arquitetura de informação e arranjo tridimensional que organiza interfaces no espaço do usuário, otimizando o campo de visão, a profundidade e a escala perceptual."
tags:
  - "spatial-computing"
  - "visionos"
  - "ergonomia-cognitiva"
  - "ui-3d"
aliases:
  - "Layout Espacial"
academic_anchors:
  - "Bowman, D. A., et al. (2004) - 3D User Interfaces: Theory and Practice"
  - "Milgram, P., & Kishino, F. (1994) - A Taxonomy of Mixed Reality Visual Displays"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added: []
sources:
  - title: "Apple Human Interface Guidelines - Spatial Layout"
    url: "https://developer.apple.com/design/human-interface-guidelines/spatial-layout"
    type: "spec"
    accessed_at: "2026-11-06"
cross_references:
  - "[[CognitiveLoad]]"
  - "[[FittsLaw]]"
  - "[[VisualHierarchy]]"
  - "[[GesturalInterfaces]]"
---

# 1. Definição Canônica

*Spatial Layout* (layout espacial) é o arranjo tridimensional e a arquitetura de informação empregados na *spatial computing* para organizar janelas, componentes de interface e objetos volumétricos no espaço físico e virtual do usuário. Em substituição às superfícies bidimensionais limitadas por telas físicas, a técnica utiliza um *canvas* infinito para distribuir o conteúdo em harmonia com o *Field of View*, a profundidade tridimensional (*Depth*) e os ajustes dinâmicos de tamanho (*Scale*). O objetivo primário é proporcionar uma interatividade intuitiva e ergonômica, mantendo a estabilidade do ambiente e o conforto visual durante a navegação.

# 2. Fundamentação Teórica e Cognitiva

A arquitetura de *Spatial Layout* baseia-se na ergonomia cognitiva e na psicologia da percepção visual aplicadas ao contexto de *spatial computing* e *Mixed Reality*:

- **Campo de Visão (*Field of View* - FOV) e Carga Ocular:** A acuidade visual humana possui zonas distintas de nitidez foveal e periférica. O posicionamento de conteúdos essenciais fora do centro do *Field of View* força movimentos excessivos de cabeça ou rotação ocular, resultando em fadiga cervical e dispersão de atenção cognitiva.
- **Ancoragem Espacial (*World-Locking* vs. *Head-Locking*):** O cérebro depende de *depth cues* — tais como oclusão, projeção de sombras, paralaxe e variações de iluminação — para interpretar a posição dos objetos no espaço. A ancoragem de elementos diretamente na visão do usuário (*head-anchored content*) causa perturbação no equilíbrio vestibular, induzindo claustrofobia e *cybersickness*. Por outro lado, a fixação no espaço físico (*world-anchored content*) respeita a propriocepção e a sensação de presença.
- **Constância de Tamanho e Escola Dinâmica (*Dynamic Scale*):** Para evitar constante esforço de reacomodação ocular, os sistemas operacionais espaciais reajustam a escala física dos objetos à medida que eles se afastam do observador. Isso preserva a dimensão angular retinal (medida em *angular points*), reduzindo o estresse acomodativo decorrente do *vergence-accommodation conflict*.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas de Design Espacial

1. **Alinhamento na Linha de Visão Confortável:** Apresente janelas e objetos primários diretamente na *line of sight* padrão do usuário, considerando variações de postura corporal (como sentada, ereta ou reclinada).
2. **Profundidade para Comunicação de Hierarquia:** Desloque elementos secundários no *z-axis* para sinalizar transições de contexto ou sobriedade modal. Quando um componente assume a prioridade, o plano posterior recua visualmente.
3. **Priorização de Interações por Gestos Indiretos:** Desenvolva a interface privilegiando *indirect gestures*, combinando *gaze tracking* com acionamentos manuais sutis efetuados à distância, o que previne a exaustão física decorrente do *gorilla arm syndrome*.
4. **Aplicação Criteriosa de *Dynamic Scale* e *Fixed Scale*:** Adote *Dynamic Scale* para manter a usabilidade de janelas operacionais em qualquer distância e limite o uso de *Fixed Scale* a modelos tridimensionais que demandem fidelidade às dimensões físicas reais.
5. **Zoneamento de Acionamento e *Hover Effect*:** Mantenha um espaçamento adequado entre componentes interativos (com separação livre recomendada entre centros de alvos) para assegurar o correto acionamento das respostas visuais de *hover effect*, impedindo seleções acidentais.

### Anti-padrões

- **Poluição Espacial (*Spatial Clutter*):** O excesso de janelas abertas simultaneamente obstrui a percepção do *passthrough*, gerando desorientação e elevada carga mental.
- **Volume Excessivo em Tipografia (*3D Text*):** Adicionar profundidade tridimensional acentuada em textos legíveis gera distorção e sombras parasitas que dificultam a leitura.
- **Interface Ancorada na Cabeça (*Head-Anchored UI*):** Fixar painéis operacionais de forma rígida ao plano visual do usuário limita a visão periférica e compromete a naturalidade de movimento.
- **Sobreposição de Áreas Selecionáveis:** Permitir o cruzamento espacial de componentes interativos prejudica a precisão do acionamento via *gaze tracking*.

# 4. Métricas e Impacto em Produto

| Métrica | Descrição do Impacto | Método de Avaliação |
| :--- | :--- | :--- |
| **Taxa de Desconforto Vestibular/Ocular** | Avalia a incidência de sintomas de fadiga física e *cybersickness* em uso contínuo. | Questionário SSQ (*Simulator Sickness Questionnaire*) e diretrizes ISO 9241-394. |
| **Precisão de Seleção por Ocular (*Gaze Accuracy*)** | Mede a eficiência no direcionamento do olhar até o disparo correto do *hover effect*. | Análise de *eye-tracking logs* e taxa de erros de seleção por alvo. |
| **Tempo de Conclusão de Tarefa (*Task Completion Time*)** | Quantifica a agilidade de navegação e execução de ações no espaço tridimensional. | Testes de usabilidade quantitativos com medição cronometrada. |
| **Índice de Carga Mental (NASA-TLX)** | Avalia a sobrecarga cognitiva imposta pela organização tridimensional das janelas. | Aplicação do protocolo padronizado NASA-TLX pós-teste de usabilidade. |

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

- [[CognitiveLoad]] — A gestão da quantidade de janelas visíveis minimiza a sobrecarga de processamento mental.
- [[FittsLaw]] — A relação entre o tamanho angular do alvo e a distância do olhar no acionamento de componentes.
- [[VisualHierarchy]] — A utilização do *z-axis* estabelece diferentes planos de prioridade visual na interface.
- [[GesturalInterfaces]] — O posicionamento espacial dos elementos determina o tipo de gesto (direto ou indireto) aplicável.

### Fontes
- **Apple Human Interface Guidelines.** *Spatial Layout*. Disponível em: <https://developer.apple.com/design/human-interface-guidelines/spatial-layout>. Acesso em: 06 nov. 2026.
- **Bowman, Doug A., et al.** *3D User Interfaces: Theory and Practice*. Addison-Wesley, 2004.
- **Milgram, Paul; Kishino, Fumio.** *A Taxonomy of Mixed Reality Visual Displays*. IEICE Transactions on Information and Systems, v. E77-D, n. 12, p. 1321-1329, 1994.