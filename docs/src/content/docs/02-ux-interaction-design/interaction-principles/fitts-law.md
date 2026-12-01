---
title: "Fitts's Law"
slug: "fitts-law"
id: "fitts-law-02-01"
domain: "02-ux-interaction-design"
subdomain: "interaction-principles"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Modelo matemático e psicofísico de interação humano-computador que postula que o tempo necessário para mover um apontador até uma área de destino é uma função da distância até o alvo e da largura do mesmo."
tags:
  - "interaction-design"
  - "usability"
  - "ergonomics"
  - "hci"
aliases:
  - "Lei de Fitts"
academic_anchors:
  - "Fitts, P. M. (1954) - The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement"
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
  - "[[SteeringLaw]]"
---

# 1. Definição Canônica

A **Fitts's Law** (traduzida historicamente como Lei de Fitts) é um princípio fundamental do *Human-Computer Interaction* (HCI) e da ergonomia cognitiva. Formulada originalmente por Paul Fitts em 1954, a lei estabelece que o *Movement Time* (MT) necessário para deslocar um atuador (como o cursor do mouse ou o dedo do usuário) em direção a um alvo (*target*) é proporcional à distância (*Distance* ou *Amplitude*) até o alvo e inversamente proporcional ao tamanho (*Width*) da área delimitada do alvo.

Matematicamente, a relação é expressa pela equação:

$$MT = a + b \cdot \text{ID}$$

Onde $\text{ID}$ representa o *Index of Difficulty* (Índice de Dificuldade), calculado por:

$$\text{ID} = \log_2\left(\frac{2D}{W}\right)$$

Nesta formulação, $a$ e $b$ são constantes empíricas dependentes do dispositivo de entrada e do contexto de uso, $D$ é a distância ao centro do alvo e $W$ é a largura do alvo ao longo do eixo de movimento.

# 2. Fundamentação Teórica e Cognitiva

A base teórica da Fitts's Law repousa na teoria da informação de Claude Shannon aplicada ao sistema psicomotor humano. O movimento em direção a um alvo não é uma trajetória contínua e única, mas sim um processo de feedback em malha fechada composto por duas fases distintas:

1. **Initial Ballistic Movement**: Um impulso motor de alta velocidade que cobre a maior parte da distância inicial até o alvo, guiado por controle pré-programado no sistema nervoso central.
2. **Current-Control Phase**: Uma sequência de microajustes visuo-motores de menor velocidade para desacelerar e enquadrar com precisão o atuador dentro dos limites de $W$.

Quanto menor o alvo ($W$) ou maior a distância ($D$), mais ciclos de correção visual-motora são necessários na fase de controle corrente, aumentando exponencialmente o *Index of Difficulty* ($\text{ID}$) e, consequentemente, a carga cognitiva e o tempo de execução.

Um fenômeno crucial derivado desta fórmula em interfaces gráficas de usuário (*Graphical User Interfaces* — GUIs) é a propriedade dos cantos e bordas da tela. Como o cursor do mouse não pode passar das extremidades físicas do display, a borda atua como um alvo de tamanho infinito ($W = \infty$), reduzindo a zero a necessidade de microajustes finais e eliminando o erro de ultrapassagem (*overshooting*).

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas de Design
* **Dimensionamento Proporcional da Hit Target**: Elementos de ação primários (como botões de *Call to Action*) devem possuir *hit targets* generosas, com dimensões mínimas recomendadas de $48 \times 48\text{px}$ em interfaces touch para mitigar imprecisões no toque.
* **Explorabilidade das Extremidades**: Posicionar elementos de acesso frequente (como barras de menu, botões de fechar ou rodapés fixos) nas bordas superiores ou cantos da tela para aproveitar a propriedade de largura infinita.
* **Proximidade Contextual**: Minimizar a distância física ($D$) entre a localização atual do atuador e a ação subsequente esperada, utilizando mecanismos como menus contextuais (*pop-up menus* ou *radial menus*) que surgem diretamente no ponto de clique.

### Anti-padrões de Design
* **Tiny Touch Targets**: Dispor elementos interativos críticos com áreas de clique reduzidas (ex.: botões inferiores a $24 \times 24\text{px}$) próximos a outros componentes, resultando em altas taxas de erro por clique inadvertido (*misclick*).
* **Excessive Cursor Travel**: Exigir que o usuário percorra distâncias consideráveis da tela para confirmar ações de um mesmo fluxo (ex.: um formulário no canto esquerdo com o botão de submissão isolado no canto direito inferior).
* **Dead Zones Intersubjetivas**: Deixar margens sem interatividade dentro do limite visual de um botão (*padding* não clicável), reduzindo a largura efetiva do alvo de forma desalinhada com a affordance percebida.

# 4. Métricas e Impacto em Produto

A aplicação e otimização segundo a Fitts's Law exercem impacto direto sobre a eficiência operacional e a taxa de conversão do produto:

* **Task Completion Time (TCT)**: A otimização das distâncias de percurso e do tamanho dos botões reduz o tempo médio gasto por tarefa, aumentando o rendimento (*throughput*) do usuário em aplicações de alta frequência de uso.
* **Error Rate (Misclick Rate)**: Alvos com maior $\text{ID}$ apresentam uma taxa estatisticamente superior de cliques errôneos. O aumento de $W$ reduz inversamente o *Error Rate*.
* **Throughput (TP)**: Medida padrão em testes de usabilidade segundo a norma ISO 9241-9, calculada como $\text{TP} = \frac{\text{ID}_e}{\text{MT}}$, onde $\text{ID}_e$ é o índice de dificuldade efetivo medido empiricamente.

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
* [[HicksLaw]] — Define o impacto da quantidade de opções sobre o tempo de tomada de decisão, complementando a Fitts's Law na fase pré-motora.
* [[SteeringLaw]] — Extensão da Fitts's Law para trajetórias onde o cursor deve ser mantido dentro de um canal delimitado.
* [[CognitiveLoad]] — A precisão motora exigida por alvos reduzidos consome recursos da memória de trabalho.

### Fontes
* FITTS, Paul M. The information capacity of the human motor system in controlling the amplitude of movement. *Journal of Experimental Psychology*, v. 47, n. 6, p. 381-391, 1954.
* MACKENZIE, I. Scott. Fitts' law as a research and design model in human-computer interaction. *Human-Computer Interaction*, v. 7, n. 1, p. 91-139, 1992.
* YABLONSKI, Jon. *Laws of UX: Using Psychology to Design Better Products and Services*. O'Reilly Media, 2020.