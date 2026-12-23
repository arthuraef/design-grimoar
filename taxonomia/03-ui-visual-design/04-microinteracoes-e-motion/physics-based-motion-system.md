---
title: "Physics-Based Motion System"
slug: "physics-based-motion-system"
id: "physics-based-motion-system-02-01"
domain: "03-ui-visual-design"
subdomain: "04-microinteracoes-e-motion"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Paradigma de animação em interfaces de usuário baseado nas leis da física newtoniana, utilizando equações de oscilador harmônico para calcular dinamicamente a trajetória e o tempo de transição com base em propriedades como stiffness, damping e initial velocity."
tags:
  - "motion-design"
  - "interaction-design"
  - "ui-animation"
  - "design-tokens"
aliases:
  - "Spring-Based Motion"
  - "Motion Physics"
academic_anchors:
  - "Lutteroth, C. et al. (2015) - Direct Manipulation with Physics-Based UI Animations"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added: []
sources:
  - title: "Material Design 3 Expressive: Motion Physics System"
    url: "https://m3.material.io/styles/motion/overview"
    type: "spec"
    accessed_at: "2026-11-06"
cross_references:
  - "[[Microinteractions]]"
  - "[[Affordance]]"
  - "[[DesignTokens]]"
  - "[[FittsLaw]]"
---

# 1. Definição Canônica

O **Physics-Based Motion System** (Sistema de Animação Baseado em Física) é um paradigma de modelagem de movimento em interfaces digitais no qual as animações não dependem de durações temporais pré-fixadas e curvas de interpolação estáticas (*easing curves*), mas sim da simulação contínua de forças físicas. 

Em substituição ao modelo tradicional de *easing and duration*, este sistema emprega equações matemáticas de massa e mola (*springs*). Como resultado, a velocidade, a aceleração e o tempo total da transição ajustam-se dinamicamente às interações do usuário, garantindo respostas fluidas diante de gestos contínuos, mudanças de trajetória em tempo real (*retargeting*) e variações de escala entre múltiplos formatos de dispositivo.

---

# 2. Fundamentação Teórica e Cognitiva

A mecânica do *Physics-Based Motion System* fundamenta-se nos princípios da física clássica e na psicologia da percepção visual:

1. **Equação do Oscilador Harmônico Amortecido**: O comportamento de uma *spring* dentro da interface é governado por três parâmetros primários:
   - **Stiffness**: A rigidez da mola, indicando a força de atração exercida em direção ao ponto final. Valorações elevadas aumentam a taxa de resposta e reduzem o tempo de deslocamento.
   - **Damping**: O amortecimento, responsável por dissipar a energia cinética do sistema. Um valor de *damping* igual a 1.0 resulta em um estado criticamente amortecido (sem oscilações extras), enquanto valores inferiores produzem *overshoot* e efeito de ressalto (*bounce*).
   - **Initial Velocity**: A velocidade inicial aplicada ao objeto no instante do disparo da transição ou ao soltar um componente interativo durante a manipulação direta.

2. **Alinhamento do Modelo Mental e Redução de Carga Cognitiva**: O sistema de visão humano é altamente especializado no rastreamento de objetos físicos que respeitam as leis de conservação de energia e inércia. Ao replicar dinâmicas naturais, a interface exige menor processamento mental para interpretar mudanças de estado, estabelecendo uma continuidade espacial e temporal contraintuitiva a saltos mecânicos ou interrupções abruptas (*jank*).

3. **Interrupção Dinâmica de Gestos**: Sistemas baseados em curvas de Bezier exigem a reinicialização de um ciclo de tempo ao interceptar uma animação em andamento. Já o modelo físico preserva a quantidade de movimento (*momentum*) acumulada, somando o vetor de força da nova ação ao estado cinético atual sem descontinuidade visual.

---

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

## Heurísticas de Aplicação

- **Especialização por Categoria de Propriedade**:
  - **Spatial Tokens**: Destinados a transformações geométricas (posição X/Y, escala, rotação, raio de curvatura de bordas). Permite-se o uso de *overshoot* sutil para enfatizar o aspecto tátil e expressivo da interface.
  - **Effects Tokens**: Aplicados exclusivamente a propriedades não-espaciais ou delimitadas (como opacidade, mudança de cor e variação de *elevation*). Exige-se *damping* criticamente ajustado para impedir valores matemáticos fora dos limites válidos (ex: transparência negativa ou opacidade superior a 100%).
- **Seleção do Motion Scheme**:
  - **Expressive Scheme**: Adota *stiffness* moderada e *damping* subcrítico para introduzir *bounce* proposital. Indicado para *hero moments*, botões de ação primária e microinterações focais.
  - **Standard Scheme**: Utiliza amortecimento crítico para uma convergência direta e sóbria. Recomendado para interfaces utilitárias, ferramentas profissionais de alta densidade e fluxos transacionais.
- **Gradação por Escala e Velocidade**:
  - *Fast*: Indicado para pequenas superfícies e componentes de microinteração (ex: *switches*, *checkboxes*, *icon buttons*).
  - *Default*: Adequado a expansões intermediárias e containers parciais (ex: *bottom sheets*, *navigation rails*, *cards*).
  - *Slow*: Reservado para transições globais de tela, navegação de página inteira e transformações estruturais complexas.

## Anti-padrões

- **Overshoot em Atributos de Efeito**: Atribuir parâmetros de *spatial springs* com *bounce* a propriedades de renderização visual (como *opacity* ou cor), ocasionando oscilações numéricas inválidas ou artefatos de renderização gráfica.
- **Duration Locking**: Forçar a interrupção prematura da animação via código através de temporizadores fixos em vez de aguardar a mola atingir o seu limiar natural de repouso (*rest threshold*).
- **Stiffness/Damping Mismatch**: Configurar *stiffness* extremamente baixa combinada com *damping* nulo em ambientes corporativos, impondo oscilações desnecessárias (*wobble effect*) e atrasando a conclusão das tarefas do usuário.

---

# 4. Métricas e Impacto em Produto

| Métrica de UX / Engenharia | Impacto do Physics-Based Motion | Método de Mensuração |
| :--- | :--- | :--- |
| **Perceived Latency** | Redução da sensação de atraso na resposta da interface devido à reação mecânica imediata nos eventos de *touch down/up*. | Testes de percepção e ensaios de tempo de reação com usuários. |
| **Gesture Cancellation Rate** | Queda no abandono acidental de tarefas controladas por gestos (*swipe to dismiss*), proporcionada pelo *retargeting* preciso. | Telemetria de eventos de entrada e taxas de cancelamento de gestos. |
| **Animation Jank (Dropped Frames)** | Diminuição de quadros perdidos durante interrupções, pois o motor gráfico recalcula vetores contínuos em vez de reconstruir curvas estáticas. | Profiling de desempenho de UI (ex: Android Systrace, Frame Metrics). |
| **Task Completion Time (TCT)** | Otimização do tempo de execução de fluxos quando combinada com a velocidade *fast* em componentes de decisão rápida. | Análise de funil e métricas de navegação por sessão. |

---

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

- [[Microinteractions]] — Interações pontuais aprimoradas pelo comportamento cinemático e tátil das *springs*.
- [[Affordance]] — A percepção da manipulabilidade física de um componente impulsionada pela sua resposta dinâmica.
- [[DesignTokens]] — A padronização dos parâmetros de *stiffness*, *damping* e velocidade em variáveis distribuídas no sistema.
- [[FittsLaw]] — A relação de distância e área de alvo otimizada pela precisão de acoplamento (*snap-in*) de movimentos espaciais.

## Fontes
- **Google Material Design 3 Expressive**. *Motion Physics System: Overview and Guidelines*. 2025. Disponível em: <https://m3.material.io/styles/motion/overview>.
- **Lutteroth, Christof et al**. *Direct Manipulation with Physics-Based UI Animations*. Proceedings of the ACM Conference on Human Factors in Computing Systems (CHI), 2015.
- **Apple Inc.**. *Designing Fluid Interfaces: Building Natural Gestures and Animations*. Apple Developer Documentation, 2018.