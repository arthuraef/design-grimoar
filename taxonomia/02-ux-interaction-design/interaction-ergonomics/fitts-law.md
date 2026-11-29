---
title: "Fitts's Law"
slug: "fitts-law"
id: "fitts-law-02-01"
domain: "02-ux-interaction-design"
subdomain: "interaction-ergonomics"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Modelo de controle psicomotor que determina que o tempo necessário para atingir um alvo interativo é uma função da distância até o alvo e de sua dimensão."
tags:
  - "usability"
  - "interaction-design"
  - "ergonomics"
  - "haptics"
aliases:
  - "Lei de Fitts"
  - "Fitts Law"
academic_anchors:
  - "Fitts, P. M. (1954) - The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement"
  - "MacKenzie, I. S. (1992) - Fitts' Law as a Research and Design Model in Human-Computer Interaction"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added: []
sources:
  - title: "Laws of UX - Fitts's Law"
    url: "https://lawsofux.com/en/fitts-law/"
    type: "article"
    accessed_at: "2026-11-06"
cross_references:
  - "[[HicksLaw]]"
  - "[[CognitiveLoad]]"
  - "[[SteeringLaw]]"
---

# 1. Definição Canônica

Fitts's Law (Lei de Fitts) é uma diretriz fundamental do *Interaction Design* e da ergonomia cognitiva que prevê o tempo necessário para mover um dispositivo de apontamento até uma área de destino. Formalmente, o postulado estabelece que o tempo de aquisição de um alvo é uma função logarítmica da razão entre a distância percorrida e a largura do próprio alvo.

Em sua formulação matematicamente refinada por Shannon, o modelo é expresso pela equação:

$$MT = a + b \log_2 \left( \frac{D}{W} + 1 \right)$$

Onde:
*   **$MT$** (*Movement Time*): Tempo total para execução do movimento.
*   **$a$** e **$b$**: Constantes empíricas derivadas por regressão linear, representando o tempo de reação inicial do sistema neuromuscular e a velocidade de processamento do input.
*   **$D$** (*Distance* ou *Amplitude*): Distância do ponto inicial de partida ao centro do alvo.
*   **$W$** (*Width*): Dimensão efetiva do alvo ao longo do eixo de movimento.
*   **$ID$** (*Index of Difficulty*): A componente logarítmica $\log_2(D/W + 1)$, medida em *bits*, que quantifica a complexidade informacional da tarefa motora.

# 2. Fundamentação Teórica e Cognitiva

Formulado por Paul Fitts em 1954 no contexto da psicologia experimental e adaptado para *Human-Computer Interaction* (HCI) por Stuart Card, Thomas Moran e Allen Newell no início dos anos 1980, o modelo descreve a capacidade do sistema motor humano de processar informação durante ações direcionadas.

Cognitivamente, o movimento em direção a um alvo ocorre em duas fases distintas:
1.  **Fase de Impulso Inicial (*Rapid Initial Phase*)**: Um movimento balístico de alta velocidade executado sob controle de malha aberta (*open-loop control*), cobrindo a maior parte da distância estimada.
2.  **Fase de Correção Final (*Current Control Phase*)**: Movimentos microscópicos de ajuste fino guiados por um *visual feedback loop* contínuo de malha fechada (*closed-loop control*) à medida que o cursor se aproxima dos limites de $W$.

Quanto menor for $W$ ou maior for $D$, maior será a necessidade de correções de precisão no trecho final, escalando logarítmicamente a sobrecarga motora e o tempo de execução. A invariância das bordas da tela (*screen edges*) cria casos especiais em que os limites físicos do *display* oferecem uma dimensão teórica infinita de $W$, anulando a necessidade de desaceleração ou ajustes finos de curso.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

## Heurísticas de Design
*   **Maximização de Hit Target em Ações Primárias**: Aumentar a área interativa (*bounding box*) de botões cruciais como *Call to Action* (CTA), em vez de limitar o clique estritamente aos limites visuais do vetor ou do texto.
*   **Utilização de Limites Extremos da Tela**: Posicionar elementos de acesso frequente nas bordas e cantos do *viewport* no *desktop*, reduzindo a necessidade de desaceleração motora do ponteiro.
*   **Proximidade Contextual**: Minimizar a distância $D$ agrupando seletores e menus suspensos próximos ao ponto de origem atual do cursor do usuário (menus contextuais ativados por clique com o botão direito).
*   **Adoção de Touch Targets Adequados em Touchscreens**: Garantir áreas mínimas de contato para interações móveis (por exemplo, no mínimo 48x48 dp para Android ou 44x44 pt para iOS), compensando a falta de precisão do toque humano versus o cursor de precisão.

## Anti-padrões
*   **Tiny Click Targets**: Links e ícones críticos representados com áreas de clique extremamente reduzidas (ex.: botões de fechamento de 12x12 pixels em modais), aumentando significativamente o *Index of Difficulty*.
*   **Cascading Drop-down Menus**: Menus hierárquicos aninhados que exigem do usuário o rastreamento do ponteiro por um caminho estreito e distante, gerando falhas de *hover* e acionamentos acidentais (um efeito diretamente relacionado à *Steering Law*).
*   **Dispersão Espacial de Fluxos Contínuos**: Distribuir etapas sequenciais de um formulário em extremidades opostas da interface, exigindo varreduras motoras amplas e repetitivas.

# 4. Métricas e Impacto em Produto

A implementação rigorosa dos princípios de Fitts's Law impacta quantitativamente a eficiência operacional do produto por meio das seguintes métricas de desempenho:

*   **Task Completion Time (TCT)**: A otimização das razões $D/W$ resulta na redução direta do tempo despendido para conclusão de tarefas operacionais complexas.
*   **Mis-click Rate (Taxa de Cliques Incorretos)**: O aumento proporcional de $W$ reduz a divergência motora na fase de ajuste fino, diminuindo taxas de erro e retrabalho.
*   **Throughput (TP)**: Medida padrão de desempenho em ergonomia (expressa em bits/segundo), calculada como $TP = ID / MT$. Quanto maior o *throughput*, mais eficiente é a interface em termos de capacidade de entrada motora humana.

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

## Referências Cruzadas
*   [[HicksLaw]] — Define o impacto no tempo de decisão a partir da quantidade de escolhas estruturadas.
*   [[SteeringLaw]] — Extensão de Fitts's Law para trajetórias delimitadas em interfaces.
*   [[CognitiveLoad]] — A sobrecarga motora impacta diretamente a carga cognitiva total de processamento.

## Fontes Primárias
*   Fitts, Paul M. "The information capacity of the human motor system in controlling the amplitude of movement." *Journal of Experimental Psychology*, Vol 47(6), 1954, pp. 381–391.
*   MacKenzie, I. Scott. "Fitts' law as a research and design model in human-computer interaction." *Human-Computer Interaction*, Vol 7(1), 1992, pp. 91–139.
*   Yablonski, Jon. *Laws of UX: Using Psychology to Design Better Products and Services*. O'Reilly Media, 2020.