---
title: Elevation and Surface Light
slug: elevation-and-surface-light
id: elevation-and-surface-light-03-01
domain: 04-design-systems
subdomain: componentes
status: canonical
version: 1.0.0
created_at: 2026-12-23T21:16:23.041Z
updated_at: 2026-12-23T21:16:23.041Z
summary: Modelo dimensional e de iluminação em interfaces de usuário que utiliza a profundidade no eixo Z para estabelecer hierarquia visual, affordance e separação de camadas superficiais.
tags:
  - usabilidade
  - ui-design
aliases:
  - Surface Elevation
  - Interface Lighting Model
  - Z-axis Elevation
academic_anchors:
  - "Palmer, S. E. (1999) - Vision Science: Photons to Phenomenology"
  - Gibson, J. J. (1979) - The Ecological Approach to Visual Perception
audit:
  status: APPROVED
  auditor: llm-auditor-v1
  audited_at: 2026-12-23T21:16:23.041Z
  academic_anchor_added:
    - Gibson, J. J. (1979) - The Ecological Approach to Visual Perception
    - "Palmer, S. E. (1999) - Vision Science: Photons to Phenomenology"
  claims_audited:
    - claim: Elevation and Surface Light define o sistema estrutural e óptico por meio do eixo Z e fontes de luz virtual.
      anchor: Gibson, J. J. (1979) - The Ecological Approach to Visual Perception
      verified: true
      justification: A teoria da percepção ecológica fundamenta a interpretação de pistas visuais de profundidade e superfícies no ambiente.
    - claim: A presença de sombras projetadas cria pistas monoculares de oclusão para a segregação figura-fundo.
      anchor: "Palmer, S. E. (1999) - Vision Science: Photons to Phenomenology"
      verified: true
      justification: A ciência da visão estabelece os princípios de oclusão e organização perceptual de figura e fundo em superfícies iluminadas.
  notes: Aprovado pelo auditor LLM contra a fonte ingerida (tentativa 2); metadados gravados pelo código.
sources:
  - title: Elevation and Surface Light
    url: https://m3.material.io/foundations/elevation/overview
    type: article
    accessed_at: 2026-12-23
cross_references:
  - "[[Affordance]]"
  - "[[VisualHierarchy]]"
  - "[[SpatialCognition]]"
  - "[[DesignTokens]]"
distinction_criteria: []
typed_relations: []
---

# 1. Definição Canônica

**Elevation and Surface Light** (Elevação e Luz de Superfície) define o sistema estrutural e óptico pelo qual elementos de uma interface gráfica de usuário são dispostos ao longo do *Z-axis* (eixo Z de profundidade ortogonal à tela) e iluminados por uma fonte de luz virtual. Esse modelo atribui valores mensuráveis de distância (tipicamente expressos em *density-independent pixels* ou `dp`) entre planos de superfícies sobrepostas, manipulando *ambient light* (luz ambiental) e *key light* (luz direcional) para projetar sombras e alterar tonalidades de superfície (*tonal surface tint*). 

A função primária desse sistema é expressar a hierarquia de camadas, a precedência de interação e a relação de dependência entre *containers* sem depender exclusivamente de linhas de contorno (*borders*) ou mudanças drásticas de cor.

---

# 2. Fundamentação Teórica e Cognitiva

A eficácia do sistema de *Elevation and Surface Light* fundamenta-se nos princípios da percepção de profundidade (*depth perception*) e na teoria da percepção ecológica de James J. Gibson:

1. **Segregação Figura-Fundo (*Figure-Ground Segregation*):** A presença de sombras projetadas (*cast shadows*) sob um *container* cria uma pista monocular de oclusão (*occlusion*), sinalizando ao sistema visual que a superfície elevada flutua acima do plano de fundo (*canvas*).
2. **Pistas de Iluminação e Sombreamento (*Shading and Lighting Cues*):** O cérebro humano opera sob a premissa cognitiva de que a fonte luminosa primária provém de cima (*top-down lighting assumption*). A convergência de uma *key light* (que projeta sombras suaves e direcionadas) com uma *ambient light* (que suaviza o contraste geral) imita o comportamento do mundo físico, reduzindo a carga cognitiva necessária para interpretar a tridimensionalidade simulada.
3. **Percepção de *Affordance* Interativa:** Elementos com maior *Elevation* transmitem a percepção de estarem fisicamente mais próximos do usuário. Essa proximidade percebida atua como uma pista comportamental de que o elemento é manipulável ou requer atenção imediata (ex.: *Floating Action Buttons*, *Dialogs* e *Menus*).
4. **Evolução do Sombreamento para Cor (*Tonal Elevation*):** Em sistemas modernos como o *Material Design 3*, a dependência de sombras profundas foi refinada. A *Elevation* é expressa simultaneamente pela projeção de sombra e pela aplicação de um *surface tint* (uma camada sutil de cor da paleta primária mesclada à cor da superfície), otimizando a acessibilidade em *Dark Theme*, onde sombras puras perdem o contraste perceptível contra fundos escuros.

---

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas de Design
- **Hierarquia Estrita de Eixo Z:** Atribua níveis de *Elevation* proporcionais à transitoriedade e à precedência do componente. 
  - *Level 0*: *Background Canvas*, *Flat Cards*.
  - *Level 1*: *Elevated Cards*, *Top App Bars* em rolagem.
  - *Level 2*: *Navigation Drawers*, *Small FABs*.
  - *Level 3*: *Dropdown Menus*, *Action Sheets*.
  - *Level 4-5*: *Modals*, *Dialogs*, *Picker Windows*.
- **Consistência da Fonte de Luz (*Light Source Consistency*):** Mantenha o vetor da *key light* uniforme em todo o sistema de design (geralmente apontando verticalmente para baixo com um leve deslocamento no eixo Y) para evitar sombras conflitantes que quebrem o modelo mental espacial.
- **Ajuste Dinâmico em *Dark Theme*:** Reduza o *blur radius* e a opacidade das sombras em temas escuros e aumente a intensidade do *tonal surface tint* para garantir a diferenciação visual entre superfícies sobrepostas.

### Anti-padrões
- **Shadow Stacking / Shadow Pollution:** Sobrepor múltiplos elementos elevados com altas opacidades de *box-shadow*, gerando ruído visual e áreas escuras densas que degradam a legibilidade.
- **Elevation Inversion:** Posicionar elementos estáticos de leitura em níveis de *Elevation* superiores aos de elementos interativos modais, quebrando a ordem natural de foco e a árvore de acessibilidade (*accessibility tree*).
- **Sombras Puramente Decorativas:** Aplicar parâmetros de *drop shadow* arbitrários desacoplados da escala global de *Design Tokens*, destruindo a consistência espacial do produto.

---

# 4. Métricas e Impacto em Produto

A implementação padronizada de *Elevation and Surface Light* afeta diretamente métricas de usabilidade e engenharia de software:

- **Redução do Tempo de Identificação (*Time to First Interaction*):** A clareza espacial fornecida por planos de elevação corretos reduz em milissegundos o tempo que o usuário leva para localizar o ponto focal primário (ex.: *Primary Action Button*).
- **Eficiência de Renderização (FPS / Graphics Performance):** O uso excessivo de *box-shadow* com alto *blur-radius* e múltiplas camadas acarreta alto custo de renderização na GPU (*layout repaints* e *compositing*). A migração para *tonal surface tints* (propriedades puras de `background-color`) reduz a carga de renderização gráfica, mantendo a taxa de quadros estável em dispositivos móveis de baixo desempenho.
- **Manutenibilidade via Tokens:** A abstração dos parâmetros de iluminação em *tokens* semânticos (ex.: `md.sys.elevation.level2`) simplifica a manutenção global de temas claro/escuro e acelera a entrega de componentes por equipes de *Design System*.

---

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

- [[Affordance]] — A capacidade de superfícies elevadas sinalizarem interatividade.
- [[VisualHierarchy]] — A organização de elementos por importância visual e espacial.
- [[SpatialCognition]] — A interpretação mental de estruturas e planos dentro da interface.
- [[DesignTokens]] — A codificação dos valores de *Elevation* e *Surface Light* em variáveis reaproveitáveis.

### Fontes
- GIBSON, James J. *The Ecological Approach to Visual Perception*. Boston: Houghton Mifflin, 1979.
- GOOGLE. *Material Design 3: Elevation System*. Disponível em: <https://m3.material.io/foundations/elevation/overview>. Acesso em: 2024.
- PALMER, Stephen E. *Vision Science: Photons to Phenomenology*. MIT Press, 1999.
- W3C. *CSS Backgrounds and Borders Module Level 3: Box Shadow Property*. W3C Recommendation.