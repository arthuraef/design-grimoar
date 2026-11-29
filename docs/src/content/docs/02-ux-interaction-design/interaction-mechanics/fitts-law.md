---
title: "Fitts's Law"
slug: "fitts-law"
id: "fitts-law-02-01"
domain: "02-ux-interaction-design"
subdomain: "interaction-mechanics"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Fitts's Law is a predictive human-computer interaction model stating that the time required to rapidly move to a target area is a function of the ratio between the distance to the target and the width of the target."
tags:
  - "interaction-design"
  - "usability"
  - "ergonomics"
  - "human-computer-interaction"
  - "fitts-law"
aliases:
  - "Fitts Law"
academic_anchors:
  - "Fitts, Paul M. (1954) - The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement"
  - "MacKenzie, I. Scott (1992) - Fitts' Law as a Research and Design Tool in Human-Computer Interaction"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added:
    - "Fitts, Paul M. (1954)"
    - "MacKenzie, I. Scott (1992)"
sources:
  - title: "Laws of UX - Fitts's Law"
    url: "https://lawsofux.com/en/fitts-law/"
    type: "article"
    accessed_at: "2026-11-06"
cross_references:
  - "[[HicksLaw]]"
  - "[[CognitiveLoad]]"
  - "[[DohertyThreshold]]"
---

# 1. Definição Canônica

**Fitts's Law** (Lei de Fitts) é um modelo preditivo de desempenho humano-motor que estabelece que o tempo necessário para mover um apontador até uma área de destino é determinado pela relação entre a distância até o alvo e a dimensão espacial do próprio alvo. Formulado originalmente em termos de *information theory*, a lei demonstra matematicamente que alvos menores e mais distantes exigem maior tempo de execução e esforço de precisão motor-visual, enquanto alvos maiores e mais próximos otimizam a velocidade de captura da *interaction interface*.

A expressão matemática formal padronizada pela *Shannon formulation* (proposta por I. Scott MacKenzie) é expressa como:

$$MT = a + b \cdot \log_2\left(\frac{D}{W} + 1\right)$$

Onde:
* **$MT$ (Movement Time):** O tempo total para concluir o movimento de seleção.
* **$a$ e $b$:** Constantes empíricas derivadas por regressão linear dependentes do *input device* e do contexto motor.
* **$D$ (Distance):** A distância física ou espacial do ponto inicial até o centro do alvo (*target*).
* **$W$ (Width):** A largura ou dimensão do alvo ao longo do eixo do movimento.
* **$\log_2\left(\frac{D}{W} + 1\right)$ (Index of Difficulty - ID):** O nível de dificuldade da tarefa mensurado em *bits*.

---

# 2. Fundamentação Teórica e Cognitiva

Desenvolvida pelo psicólogo Paul Fitts em 1954 na Ohio State University, a lei estendeu os princípios do *Shannon-Hartley theorem* da *information theory* para a cinemática humana. Fitts postulou que o sistema de controle motor humano atua como um canal de comunicação com capacidade limitada de processamento de informação, medida em *bits per second*.

Do ponto de vista neurológico e cognitivo, a navegação em direção a um alvo digital ocorre em duas fases cinemáticas distintas:
1. **Initial Impulse Phase (Ballistic Movement):** Um movimento balístico rápido de alta velocidade orientado em direção genérica ao alvo, executado pelo sistema motor sem reflexo corretivo imediato.
2. **Current Control Phase (Visual Feedback Loop):** Uma sequência de microajustes finos baseados no *visual feedback*, onde o cérebro processa continuamente a desaceleração para posicionar o cursor ou o membro dentro dos limites espaciais da *bounding box* do alvo.

Quando o *Index of Difficulty* (ID) aumenta devido a um *target width* reduzido, a duração da *current control phase* se expande exponencialmente, exigindo maior *attentional load* e elevando a probabilidade de erro motor (*misclick* ou *touch overshoot*). Em *graphic user interfaces* (GUI) e *touch interfaces*, a adaptação de Card, Moran e Newell (1983) provou a aplicabilidade universal do modelo para *mouse cursors*, *trackpads*, *stylus* e *touchscreen inputs*.

---

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas de Design
* **Ampliamento de Interactive Target Sizes:** Os componentes de alta frequência de uso ou ação primária (*primary Call to Action*) devem ter dimensões espaciais substanciais. Em *touchscreens*, adotar dimensões mínimas recomendadas de $48 \times 48\text{ dp/px}$ para acomodar a variação antropométrica do *thumb zone*.
* **Aproveitamento das Infinite Edges:** Os cantos e bordas extremas de telas operadas por *mouse* possuem um *target width* conceitualmente infinito, pois o cursor não pode ultrapassar o limite do *viewport*. Alocar *navigation bars*, menus operacionais e botões de fechamento nestas extremidades reduz o tempo de alcance ao eliminar a necessidade de parada fina.
* **Aumento da Target Clickable Area via Hitbox Expansion:** Estender a *bounding box* clicável para cobrir não apenas o elemento de texto ou ícone, mas todo o *padding* do *container* visual (ex.: aplicar *full-card clickability* em *list items* e *data tables*).
* **Minimização de Proximity Distance entre Controles Conectados:** Agrupar espacialmente elementos que fazem parte da mesma sequência de *workflow* (ex.: posicionar o botão de confirmação próximo ao último *input field* de um formulário).

### Anti-padrões
* **Micro Touch Targets:** Utilizar ícones de ação de pequenas dimensões (ex.: $16 \times 16\text{ px}$) isolados em interfaces *mobile*, resultando em alta incidência de acionamentos acidentais.
* **Hover Dropdown Cascades:** Estruturas de *flyout menus* que exigem que o usuário navegue por pontes espaciais estreitas com o cursor, onde um pequeno desvio fora dos limites fecha o submenu, forçando a reinicialização da trajetória física.
* **Excesso de Distância entre Contexto e Ação:** Posicionar a *primary CTA* no canto oposto da tela em relação ao foco visual principal do usuário, elevando desnecessariamente o *Movement Time*.
* **Text-Only Click Target:** Restringir o ponto de acionamento interativo estritamente aos contornos tipográficos das palavras em vez do bloco delimitador.

---

# 4. Métricas e Impacto em Produto

* **Movement Time (MT):** Métrica fundamental de eficiência física em *usability testing*, calculada do início do deslocamento até a confirmação da seleção.
* **Error Rate / Misclick Ratio:** A frequência percentual de cliques ou toques executados fora das margens do *target boundaries*, sinalizando alto *Index of Difficulty*.
* **Throughput (TP):** Métrica padronizada pela norma ISO 9241-9 que mede a capacidade operacional combinando velocidade e precisão em *bits per second* ($TP = \frac{ID_e}{MT}$).
* **Task Completion Time (TCT):** A aceleração nos fluxos de trabalho operacionais resulta na redução direta do *Task Completion Time* global e no desgaste motor do usuário.
* **Conversion Rate Optimization (CRO):** O dimensionamento proeminente e alinhado à *Fitts's Law* de botões de *checkout* ou cadastro impacta diretamente as taxas de conversão de funis em produtos digitais.

---

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
* [[HicksLaw]] — Relaciona o tempo de decisão baseado na seleção de opções com o tempo de movimento físico determinado por Fitts's Law.
* [[CognitiveLoad]] — A redução da precisão motora necessária diminui a carga de atenção e o estresse no processamento cognitivo.
* [[DohertyThreshold]] — A resposta imediata do sistema alinhada à otimização motora garante a manutenção do estado de fluxo do usuário.

### Fontes
* **Fitts, Paul M.** "The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement." *Journal of Experimental Psychology*, vol. 47, no. 6, 1954, pp. 381–391.
* **MacKenzie, I. Scott.** "Fitts' Law as a Research and Design Tool in Human-Computer Interaction." *Human-Computer Interaction*, vol. 7, no. 1, 1992, pp. 91–139.
* **Card, Stuart K., Moran, Thomas P., & Newell, Allen.** *The Psychology of Human-Computer Interaction*. Lawrence Erlbaum Associates, 1983.
* **Yablonski, Jon.** *Laws of UX: Design Principles for Persuasive and Ethical Products*. O'Reilly Media, 2020. Available at: [https://lawsofux.com/en/fitts-law/](https://lawsofux.com/en/fitts-law/)