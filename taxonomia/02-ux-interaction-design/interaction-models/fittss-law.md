---
title: "Fitts's Law"
slug: "fittss-law"
id: "fittss-law-02-01"
domain: "02-ux-interaction-design"
subdomain: "interaction-models"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Modelo preditivo de tempo de movimento na interação humano-computador que postula que o tempo necessário para atingir um alvo é uma função da distância até o alvo e da sua largura."
tags:
  - "interaction-design"
  - "hci"
  - "usability"
  - "ergonomics"
aliases:
  - "Fitts Law"
  - "Lei de Fitts"
academic_anchors:
  - "Fitts, P. M. (1954) - The information capacity of the human motor system in controlling the amplitude of movement"
  - "MacKenzie, I. S. (1992) - Fitts' law as a research and design model in human-computer interaction"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added: []
sources:
  - title: "Laws of UX"
    url: "https://lawsofux.com/en/fitts-law/"
    type: "article"
    accessed_at: "2026-11-06"
cross_references:
  - "[[HicksLaw]]"
  - "[[SteeringLaw]]"
  - "[[CognitiveLoad]]"
---

# 1. Definição Canônica

*Fitts's Law* (Lei de Fitts) é um modelo formal e preditivo no campo da *human-computer interaction* (HCI) que estabelece que o tempo necessário para mover um apontador até uma área de destino é uma função logarítmica da razão entre a distância até esse alvo e a largura do mesmo. Formulada originalmente pelo psicólogo Paul Fitts em 1954, a lei quantifica os limites de desempenho do sistema psicomotor humano em tarefas de *target acquisition*, constituindo um pilar fundamental para o *interaction design* de *graphical user interfaces* (GUI) e dispositivos de entrada.

# 2. Fundamentação Teórica e Cognitiva

A formulação matemática de *Fitts's Law* deriva da Teoria da Informação de Claude Shannon. A equação clássica para determinar o *movement time* (MT) expressa-se como:

$$MT = a + b \log_2 \left( \frac{2D}{W} \right)$$

Na qual:
*   $D$ representa a distância (*distance*) da posição inicial ao centro do alvo.
*   $W$ representa a dimensão ou largura (*width*) do alvo medida ao longo do eixo principal de movimento.
*   $a$ e $b$ são constantes empíricas calculadas por regressão linear (correspondendo ao tempo de reação inicial e à velocidade de operação do dispositivo).
*   O termo logarítmico $\log_2 \left( \frac{2D}{W} \right)$ constitui o *Index of Difficulty* (ID), quantificado em *bits*.

A variação desenvolvida por I. Scott MacKenzie (conhecida como formulação de Shannon) é amplamente empregada em HCI pela sua precisão empírica em distâncias reduzidas:

$$ID = \log_2 \left( \frac{D}{W} + 1 \right)$$

Do ponto de vista neurológico e de controle motor, a execução do movimento ocorre por meio de um ciclo de *closed-loop visual feedback*. O indivíduo dispara um impulso balístico primário em alta velocidade em direção ao destino, seguido por correções finas e iterativas guiadas pela visão. Quando o alvo apresenta dimensão reduzida ($W$) ou a amplitude do movimento ($D$) é elevada, a necessidade de correções diminutas cresce, aumentando o consumo de processamento neuromotor e a duração total da trajetória.

Um desdobramento notável da lei ocorre nos limites físicos da tela (*screen edges* e *corners*). Como o cursor é retido pela borda do display, esses pontos atuam como elementos de dimensão $W$ infinitamente ampla ($W = \infty$), o que reduz o *Index of Difficulty* ao nível mínimo e permite um acionamento veloz sem a necessidade de correções de precisão no encerramento do trajeto.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas Recomendadas

*   **Ampliação de *Hit Targets*:** Expandir a zona interativa clicável dos elementos sem alterar obrigatoriamente a sua representação gráfica visual. Recomenda-se dimensionar a *touch target* para um limite mínimo de 48x48 dp (no *Material Design*) ou 44x44 pt (no *iOS Human Interface Guidelines*).
*   **Otimização do *Thumb Zone*:** Dispor elementos primários de interação e navegação dentro do arco natural de alcance do polegar em dispositivos móveis, minimizando a distância $D$ em *touchscreens*.
*   **Aproveitamento de Bordas e Cantos:** Posicionar funções executadas com alta frequência (como barras de menu ou controles de comando do sistema) nas extremidades físicas da tela para utilizar a restrição do cursor.
*   **Invocação Contextual (*Pop-up Menus*):** Fazer surgir menus interativos ou *contextual menus* imediatamente ao lado do posicionamento do ponteiro, aproximando a distância $D$ do valor zero.

### Anti-padrões de Design

*   **Áreas de Acionamento Reduzidas (*Tiny Click Targets*):** Botões com áreas operacionais insuficientes forçam o usuário a realizar microajustes contínuos de posicionamento, elevando o *Index of Difficulty*.
*   **Proximidade de Ações Destrutivas:** Agrupar componentes de impacto crítico (como opções de confirmação e exclusão) em áreas diminutas e contíguas, o que eleva exponencialmente os incidentes de *misclick*.
*   **Trajetórias em Menus Cascata (*Nested Drop-down Menus*):** Exigir navegação por menus desdobráveis em níveis múltiplos, nos quais qualquer desvio do eixo direto invalida o percurso e força a reinicialização da trajetória.

# 4. Métricas e Impacto em Produto

*   **Task Completion Time (TCT):** Métrica de tempo despendido para concluir tarefas motoras. A otimização baseada em *Fitts's Law* reduz diretamente a latência em fluxos de conversão.
*   **Misclick Rate / Error Rate:** A proporção de disparos ou toques efetuados fora da *bounding box* pretendida. A expansão de $W$ acarreta uma redução drástica nessa variável de erro.
*   **Throughput (TP):** Métrica padronizada pela norma ISO 9241-9 para mensurar a eficiência de dispositivos de entrada ou layouts de interface. É expressa pela razão entre o *Index of Difficulty* e o *Movement Time* ($TP = ID / MT$), quantificada em *bits per second* (bps).

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
*   [[HicksLaw]] — Define o tempo de tomada de decisão que antecede a fase de execução motora descrita por Fitts.
*   [[SteeringLaw]] — Extensão de *Fitts's Law* aplicada à navegação de ponteiros através de canais restringidos.
*   [[CognitiveLoad]] — O grau de exigência em correções motoras de alta precisão consome recursos e eleva a carga mental.

### Fontes
*   FITTS, Paul M. The information capacity of the human motor system in controlling the amplitude of movement. *Journal of Experimental Psychology*, v. 47, n. 6, p. 381-391, 1954.
*   MACKENZIE, I. Scott. Fitts' law as a research and design model in human-computer interaction. *Human-Computer Interaction*, v. 7, n. 1, p. 91-139, 1992.
*   YABLONSKI, Jon. *Laws of UX: Using Psychology to Design Better Products & Services*. 2nd ed. Sebastopol: O'Reilly Media, 2024. Disponível em: <https://lawsofux.com/en/fitts-law/>.