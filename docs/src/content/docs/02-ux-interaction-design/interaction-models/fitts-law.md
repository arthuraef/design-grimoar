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
summary: "Modelo ergonômico preditivo do movimento humano que estabelece que o tempo necessário para alcançar um alvo é uma função logarítmica da distância até ele e do seu tamanho."
tags:
  - "fitts-law"
  - "usabilidade"
  - "interaction-design"
  - "hci"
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
  - title: "Laws of UX"
    url: "https://lawsofux.com/en/fitts-law/"
    type: "article"
    accessed_at: "2026-11-06"
cross_references:
  - "[[HicksLaw]]"
  - "[[CognitiveLoad]]"
  - "[[SteeringLaw]]"
---

# 1. Definição Canônica

Fitts's Law (Lei de Fitts) é um modelo ergonômico preditivo da interatividade humano-computador (*Human-Computer Interaction - HCI*) e da psicologia experimental. A lei estabelece que o tempo necessário para um usuário mover um dispositivo de apontamento (*pointing device*) até uma área de destino (*target*) é uma função logarítmica da relação entre a distância até o alvo e a largura espacial do próprio alvo ao longo do eixo de movimento.

# 2. Fundamentação Teórica e Cognitiva

Formulada por Paul Fitts em 1954 a partir da análise da capacidade de processamento do sistema motor humano, a lei foi adaptada para o design de interfaces computacionais por I. Scott MacKenzie utilizando a variação proposta por Claude Shannon na teoria da informação.

A expressão matemática padrão da relación é dada por:

$$MT = a + b \cdot \log_2 \left( \frac{D}{W} + 1 \right)$$

Onde:
- **$MT$ (*Movement Time*)**: O tempo total necessário para completar a ação motora.
- **$a$ e $b$**: Constantes empíricas que representam o tempo de reação inicial do hardware/sistema biológico e a velocidade do dispositivo de entrada, respectivamente.
- **$D$ (*Distance*)**: A distância do ponto de origem inicial do apontador até o centro do *target*.
- **$W$ (*Width*)**: A dimensão ou extensão efetiva do *target* ao longo da linha de movimento.
- **$ID$ (*Index of Difficulty*)**: O termo logarítmico $\log_2 \left( \frac{D}{W} + 1 \right)$, expresso em *bits*, que quantifica a complexidade motora da tarefa.

Sob a perspectiva da psicologia cognitiva e do *motor control*, o movimento em direção a um alvo ocorre em duas fases principais: um salto balístico inicial em alta velocidade (*ballistic movement*) seguido por ajustes micrométricos de malha fechada (*closed-loop feedback control*) baseados em *visual feedback*. Quanto menor o alvo ou maior a distância, maior a quantidade de correções contínuas exigidas do sistema nervoso, elevando a carga cognitiva e o tempo de execução.

Em interfaces desktop, os cantos e as bordas da tela (*screen edges*) possuem um valor de $W$ teoricamente infinito (*infinite target size*), uma vez que a física do cursor previne o ultrapasse da borda gráfica, tornando tais zonas extremamente eficientes para acionamento rápido.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas de Design
- **Maximização da área interativa (*Hitbox Expansion*)**: O tamanho visual de um botão não precisa estar estritamente limitado à sua *hitbox*; expandir a área clicável ao redor dos elementos reduz drasticamente o *Index of Difficulty*.
- **Otimização de *Touch Targets***: Em ambientes móveis (*touchscreens*), a dimensão mínima recomendada para elementos acionáveis é de 48x48 dp/px para acomodar a imprecisão natural do toque humano (*finger pad size*).
- **Redução do desvio espacial de fluxos sequenciais**: Controles operados consecutivamente (ex: botão de salvar e campo de confirmação) devem ser posicionados com *distance* reduzida entre si para mitigar o tempo de deslocamento.
- **Uso estratégico das bordas em desktop**: Posicionar controles críticos, como barras de navegação ou botões de fechar, nas extremidades da interface para explorar o conceito de *infinite target size*.

### Anti-padrões
- ** *Micro-target anti-pattern* **: Utilizar links de texto pequenos ou ícones com áreas de toque reduzidas (abaixo de 24x24 px) sem espaçamento suficiente entre si.
- ** *Distance penalty* **: Posicionar a *Call to Action (CTA)* primária excessivamente distante da zona focal onde o usuário está realizando a tarefa ou a leitura.
- ** Cascata de menus voláteis (*Flyout menu drift*) **: Estruturas de *dropdown* encadeadas que exigem que o usuário mova o cursor em uma trajetória reta e estreita sem espaço para margem de erro motora, provocando fechamento acidental da interface.

# 4. Métricas e Impacto em Produto

- ** *Task Completion Time (TCT)* **: A otimização do $ID$ em fluxos transacionais (como *checkout* ou cadastro) resulta em redução mensurável do tempo gasto pelo usuário para concluir a tarefa.
- ** *Error Rate / Misclick Rate* **: O aumento adequado da largura ($W$) reduz a probabilidade de cliques acidentais em elementos adjacentes.
- ** *Throughput (TP)* **: Medida em *bits per second*, avalia a taxa de transferência de informação do usuário ao interagir com o sistema, servindo como benchmark para eficiência de *input devices* e layouts de interface.
- ** Taxa de Conversão em CTAs **: Elementos com maior saliência espacial e menor distância do foco ativo apresentam acentuado incremento nas taxas de cliques e conversão direta.

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
- [[HicksLaw]]
- [[CognitiveLoad]]
- [[SteeringLaw]]

### Fontes
- Fitts, Paul M. "The information capacity of the human motor system in controlling the amplitude of movement." *Journal of Experimental Psychology*, vol. 47, no. 6, 1954, pp. 381–391.
- MacKenzie, I. Scott. "Fitts' law as a research and design model in human-computer interaction." *Human-Computer Interaction*, vol. 7, no. 1, 1992, pp. 91–139.
- Yablonski, Jon. *Laws of UX: Using Psychology to Design Better Products and Services*. O'Reilly Media, 2020.