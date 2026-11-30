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
summary: "Modelo preditivo do movimento humano que estabelece que o tempo necessário para atingir um alvo é uma função direta da distância até ele e inversamente proporcional ao seu tamanho."
tags:
  - "interaction-design"
  - "hci"
  - "usability"
  - "ergonomics"
aliases:
  - "Lei de Fitts"
academic_anchors:
  - "Fitts, P. M. (1954) - The information capacity of the human motor system in controlling the amplitude of movement"
  - "MacKenzie, I. S. (1992) - Fitts' law as a research and design model in human-computer interaction"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added:
    - "Fitts, P. M. (1954)"
    - "MacKenzie, I. S. (1992)"
sources:
  - title: "Laws of UX: Fitts's Law"
    url: "https://lawsofux.com/en/fitts-law/"
    type: "article"
    accessed_at: "2026-11-06"
cross_references:
  - "[[HicksLaw]]"
  - "[[SteeringLaw]]"
  - "[[CognitiveLoad]]"
  - "[[DohertyThreshold]]"
---

# 1. Definição Canônica

**Fitts's Law** (Lei de Fitts) é um modelo científico ergonômico aplicável ao campo de *Human-Computer Interaction* (HCI) que quantifica o tempo exigido para realizar a aquisição de um alvo (*Target Acquisition*). O princípio dita que o tempo de movimento necessário para deslocar um apontador até uma área-alvo é determinado pela relação entre a distância a ser percorrida e a dimensão espacial da própria área de destino.

A formulação matemática mais amplamente empregada no design de interações digitais é a variação de Shannon proposta por I. Scott MacKenzie:

$$MT = a + b \log_2 \left( \frac{D}{W} + 1 \right)$$

Onde:
*   $MT$ (*Movement Time*): A duração temporal necessária para concluir a trajetória de aquisição do alvo.
*   $a$ e $b$: Parâmetros empíricos derivados de regressão linear que representam, respectivamente, o tempo de reação inicial/interrupção e o coeficiente de velocidade do dispositivo de entrada (*input device*).
*   $D$ (*Distance*): A distância medida entre a posição inicial do cursor/indicador e o centro da área de destino.
*   $W$ (*Width*): A dimensão efetiva do alvo ao longo do eixo de movimento.
*   $\log_2 \left( \frac{D}{W} + 1 \right)$: O Índice de Dificuldade (*Index of Difficulty* ou $ID$), expresso em *bits*.

---

# 2. Fundamentação Teórica e Cognitiva

Originalmente formulada pelo psicólogo Paul Fitts em 1954 no âmbito da psicologia experimental, a lei fundamenta-se na capacidade de processamento de informação do sistema neuromuscular humano. Na década de 1980, Stuart Card, Thomas Moran e Allen Newell adaptaram o conceito para a interação com interfaces gráficas computacionais (*Graphical User Interfaces*).

A mecânica do movimento humano de aquisição de alvos desdobra-se em duas fases neurológicas sequenciais:
1.  **Initial Ballistic Phase:** Um impulso motor primário de alta velocidade e grande amplitude que projeta o apontador na direção aproximada da zona de destino, sem dependência imediata de *feedback* visual refinado.
2.  **Visual Checking Phase:** Uma etapa secundária caracterizada por microajustes sucessivos de baixa velocidade guiados pelo controle visomotor continuo em tempo real, visando enquadrar o apontador nos limites exatos da área de clique (*hit area*).

À medida que o *Index of Difficulty* eleva-se — seja pela redução de $W$ ou pelo aumento de $D$ —, o esforço de processamento exigido do *motor cortex* expande-se exponencialmente. Isso resulta em maior latência temporal e em aumento da incidência de erros operacionais, como *misclicks* ou toques fora da zona interativa (*miss-taps*).

Em ambientes de desktop, a dinâmica da Fitts's Law adquire uma propriedade particular conhecida como alvos infinitos (*infinite targets*). Uma vez que as bordas periféricas e os cantos superiores e inferiores da tela atuam como barreiras físicas intransponíveis para o cursor do mouse, a dimensão espacial $W$ atinge um valor virtualmente infinito no vetor de movimento para além do limite do *viewport*. Consequentemente, o *Index of Difficulty* para interações situadas nessas extremidades é reduzido ao mínimo teórico.

---

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas de Design
*   **Expansão da Hit Area:** Estender a zona clicável dos elementos interativos por meio de *padding* invisível no *bounding box*, superando a área puramente vetorial do ícone ou texto. Em interfaces baseadas em toque (*touch interfaces*), deve-se garantir alvos com dimensões mínimas de 48x48 dp / 44x44 pt.
*   **Proximidade Contextual:** Posicionar elementos de resposta ou menus operacionais diretamente adjacentes à localização atual do foco de atenção ou do cursor (*right-click context menus*, *popovers*, *floating action buttons*). Em dispositivos móveis, elementos críticos devem situar-se na área de alcance natural do polegar (*thumb zone*).
*   **Aproveitamento de Bordas e Cantos:** Localizar comandos de altíssima frequência de uso — tais como a barra de menus do sistema no macOS ou botões operacionais da janela no Windows — nas bordas externas do visor para usufruir da condição de *infinite targets*.
*   **Escalonamento Dimensional por Relevância:** Projetar botões de ação primária (*Call-to-Action*) com dimensões visuais e áreas interativas superiores às das ações secundárias, mitigando a hesitação motora.

### Anti-padrões
*   **Micro Touch Targets:** Apresentar elementos de acionamento reduzido com espaçamento exíguo entre si em interfaces de alta densidade de pixels, sobrecarregando a fase de microajuste visual (*Visual Checking Phase*).
*   **Hit Box Restrita:** Limitar a área interativa estritamente aos traços visuais dos elementos, gerando pontos mortos intermitentes no interior do próprio ícone ou linha de texto.
*   **Trajetórias em Submenus Cascata:** Forçar o deslocamento do cursor por canais de navegação estreitos e retilíneos sem tolerância a pequenos desvios angulares (uma violação clássica expandida matematicamente pela *Steering Law*).
*   **Adjacência de Ações Destrutivas:** Posicionar botões de ações irreversíveis (ex: "Excluir") com reduzido tamanho imediatamente ao lado de botões de ação primária de confirmação, sem espaçamento protetivo (*padding* defensivo).

---

# 4. Métricas e Impacto em Produto

A aplicação criteriosa da Fitts's Law em arquiteturas de interface correlaciona-se com melhorias diretas nas seguintes métricas quantitativas de produto:

*   **Task Completion Time (TCT):** A otimização do *Index of Difficulty* reduz o tempo físico necessário para o cumprimento de tarefas operacionais e fluxos transacionais.
*   **Misclick Rate / Error Rate:** A expansão estratégica da *hit area* reduz drasticamente a taxa de cliques acidentais e falhas de toque, aumentando a eficácia da primeira tentativa (*first-click success rate*).
*   **Throughput (TP):** Indicador formal de HCI medido em *bits/segundo*, resultante da razão $TP = \frac{ID}{MT}$. Interfaces bem projetadas elevam o *Throughput* médio dos usuários durante testes formais de usabilidade.
*   **Conversion Rate (CR):** O dimensionamento generoso e o reposicionamento tático de componentes de checkout ou finalização de cadastro eliminam a fricção motora no momento decisório, otimizando as taxas de conversão de *funnels*.

---

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
*   [[HicksLaw]] — Define o tempo necessário para a tomada de decisão cognitiva que precede a fase de execução motora regida pela Fitts's Law.
*   [[SteeringLaw]] — Modelo derivado que estende a Fitts's Law para trajetórias de movimento espacialmente restritas por canais ou túneis.
*   [[CognitiveLoad]] — A redução da exigência de precisão física diminui a carga de atenção visual requerida para o controle de interface.
*   [[DohertyThreshold]] — A otimização temporal do movimento físico do usuário alinha-se aos tempos de resposta computacionais para manter o estado de fluidez.

### Fontes
*   **Fitts, P. M. (1954).** *The information capacity of the human motor system in controlling the amplitude of movement*. Journal of Experimental Psychology, 47(6), 381–391.
*   **MacKenzie, I. S. (1992).** *Fitts' law as a research and design model in human-computer interaction*. Human-Computer Interaction, 7(1), 91–139.
*   **Card, S. K., Moran, T. P., & Newell, A. (1983).** *The Psychology of Human-Computer Interaction*. Lawrence Erlbaum Associates.
*   **Yablonski, Jon (2020).** *Laws of UX: Using Psychology to Design Better Products & Services*. O'Reilly Media.
*   **Laws of UX (2026).** *Fitts's Law*. Disponível em: <https://lawsofux.com/en/fitts-law/>. Acesso em: 06 nov. 2026.