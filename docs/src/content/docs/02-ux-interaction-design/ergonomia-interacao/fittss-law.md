---
title: "Fitts's Law"
slug: "fittss-law"
id: "fittss-law-02-01"
domain: "02-ux-interaction-design"
subdomain: "ergonomia-interacao"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Modelo ergonômico da interação humano-computador que estabelece que o tempo para alcançar um alvo é função da distância até ele e da sua dimensão física."
tags:
  - "fitts-law"
  - "interaction-design"
  - "usabilidade"
  - "ergonomia"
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
  - title: "Laws of UX - Fitts's Law"
    url: "https://lawsofux.com/fittss-law/"
    type: "article"
    accessed_at: "2026-11-06"
cross_references:
  - "[[HicksLaw]]"
  - "[[CognitiveLoad]]"
  - "[[JakobsLaw]]"
  - "[[TeslersLaw]]"
---

# 1. Definição Canônica

Fitts's Law (Lei de Fitts) é um modelo de desempenho humano e princípio fundamental de *Human-Computer Interaction* (HCI) que prevê que o tempo necessário para mover um ponteiro ou efetuador até uma área de destino (*target*) é uma função logarítmica da distância (*distance*) até esse alvo e inversamente proporcional ao seu tamanho (*size/width*). Em termos práticos de design de interface, quanto menor e mais distante um elemento interativo estiver em relação à posição inicial do efetuador, maior será a latência motora exigida do usuário para concluir a seleção e maior será a probabilidade de erro de precisão.

# 2. Fundamentação Teórica e Cognitiva

Desenvolvida originalmente pelo psicólogo Paul Fitts em 1954 no contexto do controle motor humano e posteriormente introduzida na ciência da computação por Card, Moran e Newell, a lei formaliza quantitativamente a capacidade de processamento de informação do sistema psicomotor. 

A formulação matemática clássica expandida por Shannon e MacKenzie é descrita como:

$$MT = a + b \cdot \log_2\left(\frac{D}{W} + 1\right)$$

Onde:
- $MT$ (*Movement Time*): Tempo total para execução do movimento.
- $a$ e $b$: Constantes empíricas derivadas do dispositivo de entrada (*mouse*, *trackpad*, toque digital) e da população testada.
- $D$ (*Distance*): Distância física ou em pixels do ponto de origem ao centro do alvo.
- $W$ (*Width*): Largura do alvo ao longo do eixo de movimento.
- $\log_2\left(\frac{D}{W} + 1\right)$ (*Index of Difficulty* - ID): Medida em *bits* que quantifica a complexidade motora da tarefa.

Sob a perspectiva da psicologia cognitiva e neuromotora, o movimento direcionado a um alvo desdobra-se em duas fases distintas:
1. **Fase Balística (*Primary Submovement*):** Um movimento inicial rápido de malha aberta (*open-loop*), projetado pelo cérebro para cobrir a maior parte da distância estimada.
2. **Fase de Ajuste (*Secondary Submovements*):** Uma sequência de pequenas correções de malha fechada (*closed-loop*), controladas por *feedback* visual contínuo à medida que o ponteiro se aproxima do limite do alvo.

Alvos menores reduzem a tolerância a falhas na fase balística e demandam uma quantidade significativamente maior de ajustes de malha fechada. Isso eleva a carga de processamento motor e o *Cognitive Load* do usuário. Em interfaces gráficas desktop, bordas e cantos da tela possuem um tamanho virtual infinito ($W = \infty$) porque a movimentação do cursor é fisicamente contida pela borda do *display* (*infinite edges*), zerando o *Index of Difficulty* na etapa final de ajuste.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas de Design
- **Redimensionamento Estratégico de Interativos:** Ampliar a área clicável de elementos críticos de alta frequência, como botões de *Call-to-Action* (CTA), garantindo um tamanho mínimo de *touch target* (mínimo recomendável de 48x48 dp/px em interfaces móbiles).
- **Proximidade Operacional:** Posicionar componentes interativos dependentes ou de ação subsequente próximos da localização inicial do cursor ou das áreas de alcance do polegar (*thumb zone*).
- **Aproveitamento de Limiares Infinitos:** Alocar botões globais ou menus de sistema nas bordas extremas ou cantos da tela em interfaces desktop para otimizar o tempo de aquisição do alvo.
- **Expansão da Zona Ativa (*Hitbox*):** Estender a área de clique de links e ícones além dos limites visuais do elemento SVG ou do texto através de *padding* interno, sem necessariamente alterar o visual renderizado.

### Anti-padrões
- **Alvos Microdimensionados (*Tiny Touch Targets*):** Botões ou hiperlinks com reduzida área de toque que forçam correções motoras excessivas, provocando o problema de toque impreciso (*fat-finger problem*).
- **Dispersão Espacial de Controles Conectados:** Posicionar um botão de confirmação em um canto da tela enquanto o campo de entrada principal se localiza na extremidade oposta, elevando desnecessariamente o parâmetro $D$ da equação.
- **Restrição de *Hitbox* ao Rótulo:** Configurar seletores (*checkboxes* ou *radio buttons*) onde apenas a caixa visual minúscula é interativa, em vez de tornar toda a linha textual ou o container (*card*) clicável.

# 4. Métricas e Impacto em Produto

- **Task Completion Time (TCT):** A otimização do *Index of Difficulty* dos componentes reduz a latência de execução de fluxos operacionais, encurtando o tempo global de conclusão da tarefa.
- **Error Rate (Taxa de Erros por Ação):** O aumento do tamanho efetivo dos alvos diminui a incidência de cliques acidentais e seleções incorretas em elementos adjacentes.
- **Throughput (TP):** Métrica padrão de ergonomia para medir a eficiência de dispositivos de entrada e layouts de interface, quantificada em *bits per second* (bits/s).
- **Conversion Rate (Taxa de Conversão):** Em cenários de *e-commerce* e transações críticas, a redução do atrito motor na aquisição do botão de checkout diminui o abandono de fluxo no funil de conversão.

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

- [[HicksLaw]] — Complementa Fitts's Law ao focar na carga de decisão cognitiva necessária antes da execução motora.
- [[CognitiveLoad]] — A precisão motora exigida por alvos pequenos consome recursos da memória de trabalho e atenção do usuário.
- [[JakobsLaw]] — O posicionamento padronizado de componentes em alinhamento com convenções de mercado reduz tanto a distância de busca visual quanto a distância de deslocamento motor.
- [[TeslersLaw]] — A complexidade do movimento motor não desaparece; ela deve ser absorvida pelo design da interface ao expandir as zonas interativas.