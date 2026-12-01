---
title: "Fitts's Law"
slug: "fittss-law"
id: "fittss-law-02-01"
domain: "02-ux-interaction-design"
subdomain: "interaction-principles"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Modelo ergonômico de Human-Computer Interaction que prediz o tempo necessário para alcançar um alvo com base na distância até ele e na sua dimensão física."
tags:
  - "fittss-law"
  - "hci"
  - "usability"
  - "interaction-design"
aliases:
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
  - "[[SteeringLaw]]"
---

# 1. Definição Canônica

Fitts's Law (conhecida em português como Lei de Fitts) é uma lei fundamental da ergonomia e do *Human-Computer Interaction* (HCI) que estabelece que o tempo necessário para mover rapidamente um apontador até uma área de destino é uma função da razão entre a distância até o alvo e a largura do próprio alvo. 

Formulada matematicamente, a lei quantifica a capacidade de processamento motor humano ao aquisitar um *target*, ditando que elementos interativos maiores e posicionados mais próximos do ponto de origem do cursor ou do dedo do usuário reduzem significativamente o *Movement Time* e a taxa de erro de seleção.

---

# 2. Fundamentação Teórica e Cognitiva

Proposta originalmente pelo psicólogo Paul Fitts em 1954, a lei foi derivada do modelo da teoria da informação de Claude Shannon. Fitts adaptou a medição da capacidade de canal para o sistema psicomotor humano, demonstrando que o ato de alcançar um alvo envolve correções motoras de malha fechada (*closed-loop motor control*) guiadas por *visual feedback*.

A formulação matemática canônica expandida por ISO 9241-9 utiliza a variação de MacKenzie:

$$MT = a + b \cdot ID$$

Onde o *Index of Difficulty* ($ID$) é calculado por:

$$ID = \log_2 \left( \frac{D}{W} + 1 \right)$$

- **$MT$ (Movement Time):** O tempo total para completar a aquisição.
- **$a$ e $b$:** Constantes empíricas dependentes do dispositivo de entrada (*mouse*, *trackpad*, *touchscreen*) e do usuário.
- **$D$ (Distance):** Distância da posição inicial do cursor/dedo até o centro do alvo.
- **$W$ (Width):** Largura do alvo medida ao longo do eixo de movimento.

O termo $ID$ é medido em *bits*. A relação logarítmica implica um efeito de retornos decrescentes: aumentar o tamanho de um botão pequeno gera um ganho massivo de eficiência de aquisição, enquanto aumentar o tamanho de um botão que já é grande produz melhoria marginal imperceptível no $MT$.

Adicionalmente, os cantos e bordas de uma tela física atuam como alvos de tamanho infinito (*infinite targets*) em interfaces para *mouse*, pois o cursor é impedido de ultrapassar o limite da tela, reduzindo a necessidade de desaceleração e correção fina de movimento.

---

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas Design-Drive
- **Maximização do Bounding Box:** Expandir a *clickable area* ou *touch target* para além dos limites visuais do elemento textual ou ícone (respeitando o mínimo de 48x48dp/pt para interfaces móveis).
- **Proximidade Contextual:** Posicionar menus radiais ou *contextual menus* imediatamente no local onde o cursor se encontra (*pop-up menus* no clique do botão direito).
- **Aproveitamento das Bordas e Cantos da Tela:** Posicionar botões de ação críticos (*dock icons*, barras de ferramentas top/bottom) em bordas extremas para eliminar a necessidade de precisão na desaceleração do cursor.
- **Agrupamento de Ações Correlas:** Encurtar a distância $D$ entre passos subsequentes de uma tarefa colocando botões de prosseguimento (*Primary CTA*) próximos do foco visual anterior do usuário.

### Anti-padrões de Interação
- **Tiny Touch Targets:** Elementos interativos menores que $9\text{mm} \times 9\text{mm}$ em telas de toque, exigindo esforço motor excessivo e elevando a taxa de erros de toque (*fat-finger problem*).
- **Pequeno Espaçamento Inter-alvo:** Botões com ações opostas e destrutivas (ex: "Salvar" e "Excluir") colocados em extrema proximidade física com alvos de tamanho reduzido.
- **Hover Tunnels e Cascading Dropdowns:** Estruturas de menu em cascata que exigem que o usuário mova o cursor em linhas retas extremamente estreitas, ativando a restrição conhecida como *Steering Law* (uma derivada da Fitts's Law).
- **Distância Excessiva entre Campos e Botões de Submissão:** Formulários em que o botão de confirmação está posicionado no extremo oposto do último campo de entrada.

---

# 4. Métricas e Impacto em Produto

- **Task Completion Time (TCT):** A redução no $ID$ de componentes críticos diminui diretamente a latência de execução de fluxos de trabalho operacionais.
- **Throughput (TP):** Medido em bits por segundo ($bits/s$), reflete a eficiência e velocidade com que um usuário opera uma interface através de um dispositivo de entrada específico ($TP = \frac{ID}{MT}$).
- **Misclick / Mis-tap Rate:** Porcentagem de cliques fora do *bounding box* pretendido. A expansão de alvos reduz a frequência de falhas e o acionamento acidental de ações indesejadas.
- **Conversion Rate em Key CTAs:** Botões de conversão primários ajustados via Fitts's Law registram maior taxa de engajamento devido à menor atrito psicomotor na aquisição do alvo.

---

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
- [[HicksLaw]] — Define o impacto do número de opções na escolha visual/cognitiva, complementando o tempo de execução motor da Fitts's Law.
- [[CognitiveLoad]] — A carga motora e o esforço de precisão espacial afetam diretamente a memória de trabalho do usuário.
- [[SteeringLaw]] — Descreve o movimento restrito através de canais tridimensionais ou trajetórias estreitas em interfaces.

### Fontes
- Fitts, P. M. (1954). *The information capacity of the human motor system in controlling the amplitude of movement*. Journal of Experimental Psychology, 47(6), 381–391.
- Yablonski, J. (2020). *Laws of UX: Using Psychology to Design Better Products and Services*. O'Reilly Media.
- MacKenzie, I. S. (1992). *Fitts' law as a research and design model in human-computer interaction*. Human-Computer Interaction, 7(1), 91-139.
