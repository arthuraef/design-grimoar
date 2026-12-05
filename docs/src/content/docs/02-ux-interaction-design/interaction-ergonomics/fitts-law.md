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
summary: "Fitts's Law estabelece que o tempo necessário para atingir um alvo é uma função matemática direta da distância até ele e inversamente proporcional à sua dimensão espacial."
tags:
  - "fitts-law"
  - "usabilidade"
  - "interaction-design"
  - "ergonomia-digital"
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
  - "[[JakobsLaw]]"
---

# 1. Definição Canônica

Fitts's Law (Lei de Fitts) é um modelo da psicofísica e interatividade homem-computador que determina que o tempo necessário para mover um apontador até uma área de destino é uma função logarítmica da distância até o alvo dividida pela largura do alvo. No contexto de *User Experience* (UX) e *Interaction Design*, o princípio dita que elementos interativos primários devem ser dimensionados e posicionados de modo a minimizar o esforço psicomotor do usuário durante a navegação.

# 2. Fundamentação Teórica e Cognitiva

Formulada por Paul Fitts em 1954, a lei fundamenta-se na capacidade de processamento de informação do sistema motor humano. Matematicamente expressa como:

$$MT = a + b \log_2 \left( \frac{2D}{W} \right)$$

Onde:
- $MT$ representa o *Movement Time* (tempo de movimento).
- $a$ e $b$ são constantes empíricas dependentes do dispositivo de entrada (*pointing device*).
- $D$ é a *Distance* (distância até o centro do alvo).
- $W$ é a *Width* (largura ou dimensão do alvo ao longo do eixo de movimento).

O termo logarítmico $\log_2(2D/W)$ é denominado *Index of Difficulty* (ID), medido em bits. Cognitivamente, a seleção de alvos maiores ou mais próximos reduz o *Index of Difficulty*, exigindo menos correções motoras de *feedback* visual por meio do sistema nervoso central e encurtando o tempo de execução da tarefa.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Heurísticas Recomendadas
- **Maximização de Alvos Interativos**: Ampliar a área clicável (*touch target*) de botões e links primários, especialmente em *mobile interfaces* onde a entrada tátil possui menor precisão (recomendação mínima de alvos em 48x48dp ou 44x44pt).
- **Aproveitamento das Bordas e Cantos (*Screen Edges*)**: Em telas de desktop com *cursor pinning*, os cantos e bordas da tela possuem dimensão efetiva infinita ($W = \infty$), pois o ponteiro não ultrapassa o limite físico do monitor, tornando o clique extremamente rápido.
- **Proximidade de Ações Relacionadas**: Posicionar *Call to Action* (CTA) em adjacência física ao fluxo visual de atenção do usuário ou ao campo de entrada associado para reduzir a distância $D$.

### Anti-padrões a Evitar
- **Tiny Touch Targets**: Botões de ação crítica desenhados com superfícies de contato excessivamente reduzidas (ex.: ícones de fechar modais com dimensão tátil inferior a 24px).
- **Distância Físico-Espacial Excessiva**: Separar botões de confirmação do campo de entrada correspondente por grandes extensões de espaço em branco (*whitespace*), inflando o valor de $D$.
- **Alvos Flutuantes Dinâmicos**: Menus de rolagem que escondem ou alteram a posição do alvo no momento exato da aproximação do cursor, interrompendo o ciclo de *feedback* motor.

# 4. Métricas e Impacto em Produto

- **Task Completion Time (TCT)**: A aplicação direta de Fitts's Law resulta na redução quantificável do TCT em tarefas de alta frequência de uso.
- **Error Rate**: Alvos adequadamente dimensionados diminuem a ocorrência de *misclicks* e toques acidentais, otimizando o *throughput* operacional da interface.
- **Conversion Rate**: Reduzir a latência motora na conclusão de etapas de *checkout* ou formulários de *onboarding* amplia as taxas de conversão de funil.

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

- [[HicksLaw]]
- [[CognitiveLoad]]
- [[JakobsLaw]]

**Fontes:**
- Fitts, P. M. (1954). *The information capacity of the human motor system in controlling the amplitude of movement*. Journal of Experimental Psychology, 47(6), 381–391.
- Yablonski, J. (2020). *Laws of UX: Using Psychology to Design Better Products and Services*. O'Reilly Media.