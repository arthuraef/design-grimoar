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
summary: "Modelo ergonômico e psicofísico da interação humano-computador que estabelece que o tempo necessário para atingir um alvo é uma função logarítmica da distância até ele dividida por sua largura."
tags:
  - "fitts-law"
  - "usabilidade"
  - "interaction-design"
  - "ergonomia"
aliases:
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
  - title: "Laws of UX - Fitts's Law"
    url: "https://lawsofux.com/en/fitts-law/"
    type: "article"
    accessed_at: "2026-11-06"
cross_references:
  - "[[HicksLaw]]"
  - "[[CognitiveLoad]]"
  - "[[GestaltPrinciples]]"
---

# 1. Definição Canônica

**Fitts's Law** (traduzida formalmente como Lei de Fitts) é uma lei empírica da psicofísica e da ergonomia de interfaces que prevê o tempo necessário para mover rapidamente um apontador até uma área de destino. A lei estabelece que o tempo exigido para selecionar um *target* (alvo) é uma função direta da distância (*distance* ou *amplitude*) até o objeto dividida pela dimensão angular ou largura do alvo (*width*) ao longo do eixo de movimento.

Matematicamente, a formulação canônica adaptada para *Human-Computer Interaction* (HCI) por Scott MacKenzie (utilizando a variação de Shannon) é expressa como:

$$MT = a + b \cdot \log_2 \left( \frac{D}{W} + 1 \right)$$

Onde:
- **$MT$ (Movement Time):** O tempo total gasto para concluir o movimento motor.
- **$a$ e $b$:** Constantes de regressão empíricas determinadas por hardware, dispositivo de entrada e características neuromusculares do usuário.
- **$D$ (Distance):** A distância espacial do ponto inicial ao centro do alvo.
- **$W$ (Width):** A dimensão transversal do alvo projetada no vetor de aproximação do apontador.
- **$\log_2 \left( \frac{D}{W} + 1 \right)$:** Representa o **Index of Difficulty (ID)**, mensurado em *bits*.

---

# 2. Fundamentação Teórica e Cognitiva

Formulada pelo psicólogo Paul Fitts em 1954 através do estudo do controle motor humano, a lei fundamenta-se nos princípios da *Information Theory* (Teoria da Informação de Claude Shannon). O sistema neuromuscular humano é modelado como um canal de comunicação de capacidade limitada, onde o processamento de correções motoras consome largura de banda cognitiva e proprioceptiva.

O movimento do membro (ou dispositivo de encadeamento motor, como *mouse* ou *touch*) ocorre em duas fases principais:
1. **Initial Impulse (Ballistic Phase):** Um movimento rápido e amplo em direção genérica ao alvo, guiado por programas motores pré-programados no sistema nervoso central.
2. **Current Control Phase (Correction Phase):** Microajustes guiados por um *feedback loop* visual e proprioceptivo contínuo, reduzindo gradualmente a margem de erro à medida que o curso aproxima-se do alvo.

Conforme a dimensão $W$ diminui ou a distância $D$ aumenta, a taxa de microajustes na *Correction Phase* escala logaritmicamente, exigindo maior alocação de atenção visual e desaceleração neuromuscular (*speed-accuracy trade-off*).

Em sistemas operacionais desktop, as extremidades físicas do display (*screen boundaries*) introduzem a propriedade teórica de **Infinite Depth** (ou bordas infinitas). Como o cursor do sistema de ponteiro não pode ultrapassar a resolução de píxeis da tela, o parâmetro $W$ em um canto ou borda estende-se virtualmente ao infinito, reduzindo o *Index of Difficulty* (ID) a níveis mínimos para cliques periféricos.

---

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas Direcionais

- **Proximidade Contextual de Elementos Vinculados:** Reduzir a distância $D$ mantendo menus de contexto (*pie menus*, *popovers* e *flyouts*) adjacentes ao foco atual da tarefa ou ao ponto inicial do cursor.
- **Dimensionamento Proporcional à Hierarquia de Ação:** Aumentar a largura $W$ dos componentes interativos primários (ex: *Call to Action* principais, botões de salvamento) para minimizar o tempo de seleção.
- **Aproveitamento de Bordas Absolutas (Infinite Edges):** Alocar botões de acesso global ou de frequente alternância nas bordas ou cantos extremos do *viewport* em ambientes de navegação via cursor.
- **Mapeamento de Áreas de Toque (*Hit Targets*):** Em interfaces *touch*, padronizar áreas clicáveis com um mínimo recomendado de $48 \times 48$ dp (*density-independent pixels*) para compensar a imprecisão natural da anatomia digital humana (*fat-finger problem*).

### Anti-padrões Comuns

- **Micro-Targeting:** Definir áreas ativas restritas apenas aos limites de um texto ou ícone minúsculo, desconsiderando o *padding* e o *bounding box* ao redor do elemento.
- **Corner Traps sem Pinning:** Posicionar ações críticas e frequentes a distâncias extremas em relação ao fluxo operacional principal sem utilizar ancoragem na borda física do display.
- **Cascade Menus Lineares:** Desenhar submenus desdobráveis em formato de cascata estreita e longa, nos quais um desvio milimétrico no trajeto do cursor zera o processo e fecha a interface.

---

# 4. Métricas e Impacto em Produto

| Métrica de Interação | Unidade de Medida | Impacto Direto de Fitts's Law |
| :--- | :--- | :--- |
| **Task Completion Time (TCT)** | Segundos / Milissegundos | Redução direta com a diminuição média do *Index of Difficulty* em fluxos de trabalho. |
| **Error Rate / Misclick Rate** | Porcentagem (%) de cliques fora da área de ativamento | Reduz de forma inversamente proporcional ao crescimento de $W$ e otimização do *padding*. |
| **Throughput (TP)** | Bits por segundo (bits/s) | Avaliação da eficiência do dispositivo de entrada ou layout de interface via $TP = ID / MT$. |
| **Conversion Rate (Funnel)** | Taxa de conversão (%) | Aumentos em $W$ na ação primária de conversão reduzem a fricção motora e minimizam abandoned checkout. |

---

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
- [[HicksLaw]] — Regulamenta o tempo de tomada de decisão prévio à execução motora descrita por Fitts.
- [[CognitiveLoad]] — A precisão motora demandada por alvos reduzidos aumenta a carga mental do processamento visual compensatório.
- [[GestaltPrinciples]] — Princípios de agrupamento que condicionam a percepção de proximidade e alinhamento dos *targets*.

### Fontes
- FITTS, Paul M. The information capacity of the human motor system in controlling the amplitude of movement. *Journal of Experimental Psychology*, v. 47, n. 6, p. 381-391, 1954.
- MACKENZIE, I. Scott. Fitts' law as a research and design model in human-computer interaction. *Human-Computer Interaction*, v. 7, n. 1, p. 91-139, 1992.
- YABLONSKI, Jon. *Laws of UX: Using Psychology to Design Better Products & Services*. O'Reilly Media, 2020. Disponível em: <https://lawsofux.com/en/fitts-law/>. Acesso em: 06 nov. 2026.