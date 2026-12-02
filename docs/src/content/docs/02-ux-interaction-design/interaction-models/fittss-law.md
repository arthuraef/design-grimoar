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
summary: "Fitts's Law estabelece que o tempo necessário para apontar e selecionar um alvo é uma função logarítmica da razão entre a distância até o alvo e a sua dimensão física ou digital."
tags:
  - "usabilidade"
  - "interaction-design"
  - "hci"
  - "ergonomia"
aliases:
  - "Fitts Law"
  - "Lei de Fitts"
academic_anchors:
  - "Fitts, Paul M. (1954) - The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement"
  - "MacKenzie, I. Scott (1992) - Fitts' Law as a Research and Design Model in Human-Computer Interaction"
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
  - "[[DohertyThreshold]]"
---

# 1. Definição Canônica

Fitts's Law (Lei de Fitts) é um modelo de controle psicomotor que prevê a latência de execução de tarefas de apontamento motor ou seleção de elementos de interface. A lei postula formalmente que o tempo de aquisição de um alvo (target acquisition time) é proporcional à distância geométrica em relação ao cursor ou ponto focal inicial (distance) e inversamente proporcional ao tamanho perceptível ou área clicável daquele alvo (size).

Na modelagem de Human-Computer Interaction (HCI), a equação expressa que alvos maiores e posicionados mais próximos do ponto de partida de uma ação demandam consideravelmente menos tempo e esforço para serem ativados, reduzindo o índice de erro por travessia de área.

---

# 2. Fundamentação Teórica e Cognitiva

Formulada originalmente pelo psicólogo Paul Fitts em 1954 no âmbito da teoria da informação e ergonomia, a lei descreve o motor system humano sob a perspectiva da capacidade de processamento de informação medida em bits. Matematicamente, a fórmula refinada por I. Scott MacKenzie para interfaces computacionais é traduzida por:

$$MT = a + b \log_2 \left(\frac{D}{W} + 1\right)$$

Onde:
* **$MT$ (Movement Time):** O tempo total despendido para alcançar o alvo.
* **$a$ e $b$:** Constantes empíricas derivadas por regressão linear (representando o tempo de reação inicial e a velocidade motora do dispositivo de entrada).
* **$D$ (Distance):** A distância física entre o ponto de origem e o centro do alvo.
* **$W$ (Width):** A dimensão útil (largura) do alvo ao longo do eixo de movimento.
* **$\log_2\left(\frac{D}{W} + 1\right)$ (Index of Difficulty - ID):** Medido em bits, quantifica a dificuldade inerente à tarefa de apontamento.

Cognitivamente, a trajetória até o alvo é subdividida em duas fases: a *primary ballistic phase* (um movimento rápido e aproximado em direção ao objetivo) e a *secondary corrective phase* (pequenas correções visuomotoras de alta precisão). Alvos reduzidos ou distantes exigem um ciclo de feedback visual prolongado na fase corretiva, elevando o tempo de processamento cognitivo e motor.

Dispositivos com bordas de tela físicas ou lógicas introduzem alvos com dimensão virtual infinita, uma vez que o cursor não pode ultrapassar o boundary da tela, simplificando radicalmente a fase corretiva.

---

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas de Design
* **Maximização da área de toque (Touch Target Size):** Projetar áreas interativas no mínimo com $48 \times 48$ dp em interfaces de toque ou $24 \times 24$ px em computadores desktop para mitigar erros em fases de aceleração rápida.
* **Exploração das bordas e cantos da tela (Magic Corners):** Posicionar elementos críticos (ex: menus principais, botões de ação global) nos limites extremos da interface, onde o cursor para naturalmente, tornando o $W$ virtual infinito.
* **Proximidade relacional:** Posicionar botões de ação diretamente associados aos campos de entrada adjacentes, minimizando $D$.
* **Utilização de contextual menus:** Desprender ações do cabeçalho da aplicação e alocá-las no cursor via clique com o botão direito ou menus flutuantes (popovers) para zerar a distância $D$.

### Anti-padrões (Anti-patterns)
* **Tiny Interactive Targets:** Alvos reduzidos agrupados densamente, resultando em alto Index of Difficulty e alta taxa de cliques acidentais (misclicks).
* **Destructive Actions Proximity:** Agrupar botões de impacto destrutivo (ex: "Excluir") em estreita proximidade geométrica a ações neutras ou construtivas (ex: "Salvar"), sem espaço de amortecimento motor.
* **Hover Dropdown Cascades:** Menus em cascata de múltiplos níveis que exigem do usuário a navegação por corredores tridimensionais estreitos, forçando travessias motoras de alta precisão.

---

# 4. Métricas e Impacto em Produto

A aplicação e medição direta de Fitts's Law impactam diretamente as dimensões operacionais de usabilidade e eficiência de produto:

* **Task Completion Time (TCT):** A redução generalizada da distância física entre controles diminui diretamente o tempo total de conclusão de fluxos críticos de conversão.
* **Error Rate / Misclick Rate:** A ampliação do $W$ reduz significativamente cliques em zonas neutras ou botões incorretos em etapas de checkout ou cadastro.
* **Throughput (TP):** Medida padronizada em bits/segundo, que avalia o desempenho de entrada de dados combinando a precisão do usuário e a eficiência do layout espacial.

---

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
* [[HicksLaw]] — Define o impacto da quantidade de escolhas no tempo de tomada de decisão, complementando a medição do tempo de seleção motora.
* [[CognitiveLoad]] — Modulação da carga mental imposta ao usuário durante tarefas de precisão visuomotora.
* [[DohertyThreshold]] — Limite de resposta do sistema que, associado ao motor time rápido, sustenta o estado de fluxo.

### Fontes
* FITTS, Paul M. The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement. *Journal of Experimental Psychology*, v. 47, n. 6, p. 381–391, 1954.
* MACKENZIE, I. Scott. Fitts' Law as a Research and Design Model in Human-Computer Interaction. *Human-Computer Interaction*, v. 7, n. 1, p. 91–139, 1992.
* YABLONSKI, Jon. *Laws of UX: Design Principles for Persuasive and Ethical Products*. O'Reilly Media, 2020.
