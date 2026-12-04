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
summary: "Fitts's Law estabelece que o tempo necessário para selecionar ou atingir um elemento-alvo é uma função contínua que combina a distância até o objeto e a sua dimensão física."
tags:
  - "usabilidade"
  - "interaction-design"
  - "ergonomia-cognitiva"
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
  - "[[DohertyThreshold]]"
---

# 1. Definição Canônica

Fitts's Law (Lei de Fitts) é um modelo de controle psicomotor que postula que o tempo exigido para que um indivíduo mova um ponteiro ou membro até uma determinada área de destino é proporcional à distância até o alvo e inversamente proporcional à dimensão dimensional desse mesmo alvo. Formulada originalmente no âmbito da psicologia experimental e da ergonomia, a lei equaciona o esforço físico e o tempo de reação em interfaces bi e tridimensionais. 

No contexto do *interaction design*, o modelo determina que componentes interativos cruciais devem possuir dimensões suficientemente amplas e estar posicionados a distâncias mínimas do ponto de origem do cursor ou da zona de alcance natural do polegar em dispositivos móveis (*touchscreens*).

# 2. Fundamentação Teórica e Cognitiva

A base matemática da Fitts's Law é expressa classicamente pela fórmula:

$$MT = a + b \log_2 \left( \frac{2D}{W} \right)$$

Onde $MT$ representa o *Movement Time*, $D$ é a distância até o centro do alvo (*Distance*), $W$ denota a largura do alvo ao longo do eixo de movimento (*Width*), enquanto $a$ e $b$ são constantes empíricas derivadas do dispositivo de entrada e do contexto de interação. A expressão contida no logaritmo é denominada *Index of Difficulty* (ID), quantificada em *bits*.

Sob a perspectiva da psicologia cognitiva, o modelo baseia-se na teoria do processamento de informação de Shannon e na capacidade finita de controle motor humano. Ao executar um movimento direcionado, o sistema nervoso realiza sucessivos ciclos de retroalimentação visual (*closed-loop feedback*), onde micro-correções de trajetória dependem diretamente da relação espacial entre o ponto de início e o tamanho limite da região final de impacto.

Em ambientes digitais desktop, as bordas e os cantos da tela possuem um *Index of Difficulty* teoricamente nulo ou tamanho infinitamente grande, pois o cursor é impedido de ultrapassar os limites físicos do *display*, transformando os cantos da tela em alvos de captura ultraeficientes.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas Recomendadas

* **Alvos de Toque Ampliados (*Hit Targets*):** Estipule dimensões mínimas acessíveis para elementos clicáveis em telas *mobile* (no mínimo 48x48 *pixels* ou *density-independent pixels*), assegurando que a área física ativável inclua o *padding* interno do componente.
* **Proximidade Contextual de Ações:** Posicione botões de confirmação ou ações primárias de um fluxo diretamente adjacentes aos campos de dados recém-preenchidos ou ao foco de atenção corrente do usuário.
* **Exploração dos Cantos da Tela:** Aloje menus globais, controles de navegação primários ou gatilhos de contexto nas extremidades da interface gráfica em ambientes desktop para maximizar a velocidade de ancoragem do ponteiro.

### Anti-padrões a Evitar

* **Hiper-espacamento e Dispersão Spacial:** Dispersar botões de envio (*submit*) ou de confirmação a longas distâncias horizontais/verticais do objeto sob manipulação.
* **Micro-alvos Interativos:** Utilizar links puramente textuais de palavra única com áreas ativáveis idênticas ao tamanho estrito do glifo, aumentando a taxa de erro e o tempo de acionamento.
* **Zonas de Interação Móveis Desfavoráveis:** Implementar ações fundamentais de *workflow* no topo superior esquerdo em interfaces móbile voltadas para uso com uma única mão.

# 4. Métricas e Impacto em Produto

* **Task Completion Time (TCT):** A aplicação rigorosa da Fitts's Law reduz os milissegundos dispendidos durante a fase de deslocamento físico, impactando favoravelmente a eficiência geral das tarefas.
* **Error Rate (Taxa de Erro):** Alvos dimensionados adequadamente segundo a relação $D/W$ diminuem a incidência de cliques acidentais (*misclicks*) e correções não intencionais de rota.
* **Throughput (TP):** Medida de desempenho de entrada de dados que combina a precisão do movimento e a velocidade de execução, servindo como indicador de eficiência em testes de usabilidade com *hardware* específico.

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

### Referências Cruzadas
* [[HicksLaw]]
* [[CognitiveLoad]]
* [[DohertyThreshold]]

### Fontes
* FITTS, Paul M. The information capacity of the human motor system in controlling the amplitude of movement. *Journal of Experimental Psychology*, v. 47, n. 6, p. 381-391, 1954.
* MACKENZIE, I. Scott. Fitts' law as a research and design model in human-computer interaction. *Human-Computer Interaction*, v. 7, n. 1, p. 91-139, 1992.
* YABLONSKI, Jon. *Laws of UX: Using Psychology to Design Better Products and Services*. Sebastopol: O'Reilly Media, 2020.