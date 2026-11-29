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
summary: "Modelo preditivo de ergonomia de movimento que estabelece que o tempo necessário para alcançar um alvo é diretamente proporcional à distância até ele e inversamente proporcional à sua dimensão."
tags:
  - "usability"
  - "interaction-design"
  - "ergonomics"
  - "motor-control"
aliases:
  - "Lei de Fitts"
  - "Fitts Law"
academic_anchors:
  - "Fitts, P. M. (1954) - The information capacity of the human motor system in controlling the amplitude of movement"
  - "MacKenzie, I. S. (1992) - Fitts' law as a research and design model in human-computer interaction"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added: []
sources:
  - title: "Laws of UX: Fitts's Law"
    url: "https://lawsofux.com/en/fitts-law/"
    type: "article"
    accessed_at: "2026-11-06"
cross_references:
  - "[[HicksLaw]]"
  - "[[CognitiveLoad]]"
  - "[[TouchTargetSize]]"
---

# 1. Definição Canônica

**Fitts's Law** (Lei de Fitts) é um modelo formal de controle psicomotor que quantifica o tempo necessário para um elemento efetuador (como o ponteiro do mouse, um dedo ou uma caneta stylus) se deslocar até uma área de destino específica. A lei estabelece que o tempo de aquisição do alvo (*target acquisition time*) é uma função logarítmica da razão entre distância até o alvo (*distance* ou *amplitude*) e a dimensão física do alvo no eixo de movimento (*width* ou *target size*).

Formulada matematicamente pela Shannon-Shannon Extension de MacKenzie, a equação padrão é:

$$MT = a + b \cdot \log_2\left(\frac{D}{W} + 1\right)$$

Onde:
- **$MT$** (*Movement Time*): tempo total para concluir o deslocamento e a seleção.
- **$a$** e **$b$**: constantes empíricas derivadas do dispositivo de entrada e do contexto fisiológico.
- **$D$**: distância percorrida pelo cursor até o centro do alvo.
- **$W$**: largura efetiva do alvo ao longo do vetor de deslocamento.
- **$\log_2(D/W + 1)$**: denominado *Index of Difficulty* (ID), medido em *bits*.

# 2. Fundamentação Teórica e Cognitiva

Desenvolvida originalmente por Paul Fitts em 1954 no campo da psicologia experimental e posteriormente adaptada para a *Human-Computer Interaction* (HCI) por Stuart Card, Thomas Moran e Allen Newell, a lei fundamenta-se na teoria do processamento de informação aplicada ao sistema neuromotor humano.

O processo de aquisição de alvo ocorre em duas fases distintas:
1. **Fase de Movimento Balístico (Initial Impulse):** Um deslocamento de alta velocidade e baixa precisão disparado pelo sistema motor primário em direção às proximidades do destino.
2. **Fase de Correção Fina (Current Control Phase):** Ciclos de retroalimentação visual e motora (*visual feedback loop*) onde o usuário executa pequenas correções direcionais (*submovements*) para pousar dentro dos limites da *bounding box* do elemento interativo.

O componente logarítmico reflete a limitação da capacidade do canal de informação do sistema motor humano. Quanto menor o alvo em relação à distância percorrida, mais correções de micro-ajuste são exigidas, elevando o tempo total de processamento e a carga de atenção visual.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas Recomendadas

- **Maximização da Hitbox Interna:** Expandir a área clicável (*touch target*) para além dos limites estéticos do ativo gráfico por meio de *padding* invisível no *CSS* ou manipuladores de colisão estendidos.
- **Aproveitamento das Bordas Infinitas (Infinite Boundaries):** Alvos posicionados nos limites físicos da tela (ex: cantos ou bordas) possuem $W$ teoricamente infinito no ambiente desktop, pois o cursor não pode ultrapassar o limite da exibição visual.
- **Minimização da Distância Operacional:** Agrupar menus de contexto (*contextual menus*) e ações frequentes de *UI* em proximidade direta ao ponto atual de parada ou interação do cursor (*floating action buttons*, *popovers*).
- **Adequação para Viewports Móveis:** Garantir dimensões mínimas absolutas de toque para interfaces sensíveis ao toque (ex: área mínima recomendada de $48 \times 48$ dp ou $44 \times 44$ pt).

### Anti-padrões

- **Pequenas Áreas de Clique Periféricas:** Inserir links de texto ou ícones minúsculos ($< 16\text{px}$) distantes da zona primária de navegação do usuário.
- **Adjacência Destrutiva Indiferenciada:** Posicionar alvos de alto risco de erro (ex: "Excluir Conta") imediatamente contíguos a ações de alta frequência (ex: "Salvar"), onde um erro de margem psicomotora resulta em falha catastrófica de interação.
- **Menus Cascata Desalinhados (*Flyout Menus*):** Exigir trajetórias de cursor estreitas em ângulos retos rígidos para manter submenus abertos, violando a tolerância de desvio do vetor de movimento do usuário.

# 4. Métricas e Impacto em Produto

A modelagem estrita via Fitts's Law impacta de forma direta a eficiência e acessibilidade de produtos digitais.

- **Task Completion Time (TCT):** A otimização do *Index of Difficulty* reduz o tempo operacional acumulado em tarefas repetitivas de alta frequência (ex: sistemas *POS*, interfaces financeiras ou *dashboards* operacionais).
- **Throughput (TP):** Medido em bits por segundo ($bits/s$), reflete o desempenho combinado de velocidade e precisão no uso de um dispositivo de entrada.
- **Error Rate / Missed Clicks:** Aumentar o diâmetro da *hitbox* em interfaces reduz exponencialmente a taxa de cliques acidentais fora do alvo (*misclicks*), estabilizando as métricas de conversão em funis de *checkout*.

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
- [[HicksLaw]]
- [[CognitiveLoad]]
- [[TouchTargetSize]]

### Fontes
- **Fitts, P. M. (1954).** *The information capacity of the human motor system in controlling the amplitude of movement.* Journal of Experimental Psychology, 47(6), 381–391.
- **MacKenzie, I. S. (1992).** *Fitts' law as a research and design model in human-computer interaction.* Human-Computer Interaction, 7(1), 91-139.
- **Yablonski, J.** *Laws of UX: Fitts's Law*. Disponível em: <https://lawsofux.com/en/fitts-law/>. Acesso em: 06 nov. 2026.
- **ISO 9241-9:2000.** *Ergonomic requirements for office work with visual display terminals (VDTs) — Part 9: Requirements for non-keyboard input devices.*
