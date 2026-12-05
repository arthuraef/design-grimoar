---
title: "Fitts's Law"
slug: "fitts-law"
id: "fitts-law-02-01"
domain: "02-ux-interaction-design"
subdomain: "interaction-models"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Modelo preditivo de controle motor humano que estabelece que o tempo necessário para alcançar um alvo é uma função da distância até ele e da sua dimensão visual."
tags:
  - "usabilidade"
  - "interaction-design"
  - "human-computer-interaction"
  - "ergonomia"
aliases:
  - "Lei de Fitts"
academic_anchors:
  - "Fitts, P. M. (1954) - The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement"
  - "MacKenzie, I. S. (1992) - Fitts' Law as a Research and Design Model in Human-Computer Interaction"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added:
    - "Fitts, P. M. (1954)"
    - "MacKenzie, I. S. (1992)"
sources:
  - title: "Laws of UX - Fitts's Law"
    url: "https://lawsofux.com/fitts-law/"
    type: "article"
    accessed_at: "2026-11-06"
cross_references:
  - "[[HicksLaw]]"
  - "[[CognitiveLoad]]"
  - "[[SteeringLaw]]"
---

# 1. Definição Canônica

A **Fitts's Law** (Lei de Fitts) é um princípio fundamental do *Human-Computer Interaction* (HCI) e da psicofísica que modela a capacidade do sistema psicomotor humano ao interagir com interfaces físicas ou digitais. Ela postula que o tempo necessário para mover um apontador (*pointer interaction*) até uma área de destino é uma função logarítmica da razão entre a distância (*distance*) até o alvo e a largura (*width*) do próprio alvo. Em termos práticos, quanto mais distante e menor for o elemento interativo, maior será a exigência de esforço biomecânico e maior o tempo gasto pelo usuário para efetuar a aquisição do alvo (*target acquisition*).

# 2. Fundamentação Teórica e Cognitiva

Formulada originalmente por Paul Fitts em 1954, a equação matemática é expressa como:

$$MT = a + b \log_2 \left( \frac{2D}{W} \right)$$

Onde:
- **MT** (*Movement Time*): Tempo total gasto para completar o movimento motor.
- **a** e **b**: Constantes empíricas derivadas por regressão linear (intercepto e inclinação), que representam o tempo de reação do sistema e a velocidade do dispositivo de entrada.
- **D** (*Distance*): Distância do ponto inicial até o centro do alvo.
- **W** (*Width*): Dimensão do alvo ao longo do eixo de movimento.
- **$\log_2 \left( \frac{2D}{W} \right)$**: Denominado *Index of Difficulty* (ID), mensurado em *bits*.

Sob o prisma da psicologia cognitiva e do controle neuro-motor, o movimento da mão ou cursor é dividido em duas fases distintas:
1. **Initial ballistic phase**: Um movimento rápido e de malha aberta (*open-loop control*) que projeta o cursor na direção geral do alvo.
2. **Final corrective phase**: Uma série de microajustes finos baseados em *visual feedback* (*closed-loop control*) para posicionar exatamente o dispositivo dentro dos limites de *bounding box* do elemento.

Quando o *target size* diminui ou a distância aumenta, o número de ciclos de microajuste corretivo na fase final cresce exponencialmente, elevando a carga física e cognitiva exigida. Dispositivos com bordas de tela físicas ou lógicas (como no topo ou cantos de um display) conferem um *width* virtualmente infinito, pois o cursor é impedido de ultrapassar os limites da tela, tornando o tempo de acionamento drasticamente menor.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas Recomendadas
- **Dimensionamento Mínimo de Target**: Garanta uma área de toque (*touch target*) adequada em interfaces móveis (mínimo recomendado de 48x48 dp/pt) para compensar o desvio natural do indicador humano (*finger occlusion*).
- **Aproveitamento de Bordas e Cantos**: Posicione elementos primários de alta frequência de uso (como menus de sistema ou botões de controle global) nas extremidades da tela, explorando o efeito de *infinite target size*.
- **Proximidade Contextual**: Mantenha menus contextuais e ações secundárias (*popovers*, *action sheets*) próximos do ponto de foco atual do cursor para minimizar o valor de *Distance* ($D$).
- **Expansão de Target Area Ativa**: Aumente a área clicável real (*hitbox*) em relação ao seu gráfico renderizado, especialmente em ícones pequenos ou botões de alternância.

### Anti-padrões
- **Tiny Click Targets**: Utilização de links ou ícones de navegação extremamente pequenos com espaçamento reduzido entre eles, provocando alto índice de cliques acidentais (*misclicks*).
- **Excessive Travel Distance**: Posicionamento de botões de confirmação (*Primary Action*) em cantos diametralmente opostos ao campo de preenchimento ou cursor de ação corrente.
- **Nested Dropdown Menus de Alta Precisão**: Submenus que exigem que o usuário navegue o cursor através de trajetórias retilíneas estreitas sem desvio lateral (uma violação combinada da *Fitts's Law* e da *Steering Law*).

# 4. Métricas e Impacto em Produto

- **Task Completion Time (TCT)**: A otimização do *Index of Difficulty* diminui diretamente o tempo de execução de fluxos críticos de conversão (como checkout e formulários).
- **Error Rate / Misclick Rate**: Redução do percentual de toques fora do alvo pretendido em telas *touch*, o que evita a ativação incorreta de fluxos indesejados.
- **Throughput (TP)**: Medida padrão em HCI expressa em *bits per second* ($TP = \frac{ID}{MT}$), quantificando a eficiência combinada da interface e do hardware de entrada.
- **System Usability Scale (SUS)**: Melhora percebida pelo usuário em relação à facilidade de manuseio e controle biomecânico da aplicação.

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
- [[HicksLaw]] — Complementa a Fitts's Law ao focar na tomada de decisão cognitiva antes do movimento físico.
- [[CognitiveLoad]] — A frustração gerada por falhas na aquisição de alvos eleva o estresse e a carga cognitiva do usuário.
- [[SteeringLaw]] — Extensão direta da Fitts's Law para cenários em que o cursor precisa ser guiado ao longo de um canal restringido.

### Fontes
- FITTS, Paul M. The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement. *Journal of Experimental Psychology*, v. 47, n. 6, p. 381-391, 1954.
- MACKENZIE, I. Scott. Fitts' Law as a Research and Design Model in Human-Computer Interaction. *Human-Computer Interaction*, v. 7, n. 1, p. 91-139, 1992.
- YABLONSKI, Jon. *Laws of UX: Design Principles for Persuasive and Ethical Products*. O'Reilly Media, 2020.