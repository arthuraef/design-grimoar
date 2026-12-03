---
title: "Fitts's Law"
slug: "fitts-law"
id: "fitts-law-02-01"
domain: "02-ux-interaction-design"
subdomain: "interaction-mechanics"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Fitts's Law estabelece que o tempo necessário para mover um apontador até um target é uma função direta da distância até ele e inversamente proporcional ao seu tamanho."
tags:
  - "usabilidade"
  - "interaction-design"
  - "ergonomia"
aliases:
  - "Lei de Fitts"
academic_anchors:
  - "Paul M. Fitts (1954) - The information capacity of the human motor system in controlling the amplitude of movement"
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
  - "[[JakobsLaw]]"
---

# 1. Definição Canônica
Fitts's Law (Lei de Fitts) é um modelo de controle motor humano que quantifica a relação entre o tempo necessário para selecionar um *target* gráfico, a distância física até esse objetivo e a sua dimensão espacial. No contexto de *User Experience* (UX) e *Interaction Design*, o princípio determina que elementos interativos maiores e localizados em menor amplitude de distância em relação ao cursor ou ponto de toque reduzem expressivamente a latência motora do usuário e diminuem a ocorrência de erros de precisão.

# 2. Fundamentação Teórica e Cognitiva
Formulada originalmente por Paul Fitts em 1954 no âmbito da psicologia experimental e da ergonomia, a lei aplica preceitos da Teoria da Informação à velocidade e precisão dos movimentos anatômicos humanos. O nível de exigência motora da tarefa é mensurado pelo *Index of Difficulty* (ID), cuja unidade é expressa em *bits*, seguindo a formulação matemática de Shannon:

$$ID = \log_2 \left( \frac{D}{W} + 1 \right)$$

Nesta equação, $D$ representa a distância (*distance*) percorrida até a meta e $W$ corresponde à largura (*width*) do *target* mensurada no eixo do deslocamento.

A base neurológica da lei fundamenta-se nos ciclos de realimentação proprioceptiva e feedback visual. Movimentos direcionados a *targets* distantes ou reduzidos impõem a necessidade de correções micro-ajustadas de alta frequência (*fine motor control*). Por outro lado, alvos com grande área de captura ou dispostos em limites físicos do *display* (*screen edges*) eliminam o custo cognitivo de desaceleração controlada, visto que o próprio limite geométrico da interface atua como uma barreira física de parada.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

## Heurísticas de Aplicação:
- **Maximização da Bounding Box:** Expandir a superfície clicável (*touch target*) para além das margens do ativo visual interno, garantindo dimensões mínimas de 48x48 dp para interfaces touch.
- **Exploração de Cantos e Bordas:** Posicionar elementos operacionais de uso crítico nas extremidades da *viewport*, convertendo a barreira física da tela em um *target* de dimensão virtualmente infinita.
- **Proximidade Contextual do Cursor:** Posicionar menus contextuais, *tooltips* interativas e *Call to Action* (CTA) em adjacência imediata ao ponto focal operacional corrente, minimizando a variável $D$.

## Anti-padrões:
- **Hiper-microtamanho de Controles:** Utilizar hiperlinks textuais densos ou botões com dimensão física reduzida, forçando ciclos extras de ajuste motor fine-tuned (*overshooting* e *undershooting*).
- **Dispersão Espacial de Ações Dependentes:** Alocar botões de confirmação e cancelamento em posições diametralmente opostas dentro de *dialogs* ou *modals*.
- **Transposição Direta de Cursor para Touch Screen:** Replicar padrões dimensionais de desktop em layouts para smartphones sem considerar a imprecisão natural do polegar humano (*thumb zone*).

# 4. Métricas e Impacto em Produto
A aplicação consistente de Fitts's Law impacta de forma mensurável indicadores de performance de interface:
- **Task Completion Time (TCT):** Redução direta da duração requerida para concluir fluxos operacionais e conversões.
- **Interaction Error Rate:** Queda acentuada na taxa de toques desalinhados ou cliques errôneos fora da zona interativa (*miss-clicks*).
- **Throughput (TP):** Aumento do índice de capacidade de processamento de entrada de dados do usuário por unidade de tempo, medido em *bits/s*.

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes
- [[HicksLaw]]
- [[JakobsLaw]]

- Fitts, Paul M. (1954). *The information capacity of the human motor system in controlling the amplitude of movement*. Journal of Experimental Psychology.
- Yablonski, Jon (2020). *Laws of UX: Using Psychology to Design Better Products & Services*. O'Reilly Media.