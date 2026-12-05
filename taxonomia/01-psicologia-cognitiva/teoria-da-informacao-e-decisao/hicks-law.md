---
title: "Hick's Law"
slug: "hicks-law"
id: "hicks-law-01-01"
domain: "01-psicologia-cognitiva"
subdomain: "teoria-da-informacao-e-decisao"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Princípio da psicologia cognitiva que estabelece que o tempo necessário para tomar uma decisão aumenta logaritmicamente conforme o número e a complexidade das opções disponíveis se multiplicam."
tags:
  - "ux-design"
  - "psicologia-cognitiva"
  - "tomada-de-decisao"
  - "cognitive-load"
aliases:
  - "Hick-Hyman Law"
  - "Lei de Hick"
academic_anchors:
  - "Hick, W. E. (1952) - On the rate of gain of information"
  - "Hyman, R. (1953) - Stimulus information as a determinant of reaction time"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added: []
sources:
  - title: "Laws of UX: Hick's Law"
    url: "https://lawsofux.com/hicks-law/"
    type: "article"
    accessed_at: "2026-11-06"
  - title: "On the rate of gain of information"
    url: "https://doi.org/10.1080/17470215208416600"
    type: "paper"
    accessed_at: "2026-11-06"
cross_references:
  - "[[CognitiveLoad]]"
  - "[[ChoiceOverload]]"
  - "[[ProgressiveDisclosure]]"
  - "[[FittsLaw]]"
  - "[[DohertyThreshold]]"
---

# 1. Definição Canônica

*Hick's Law* (formalmente conhecida como *Hick-Hyman Law*, traduzida no contexto lusófono como Lei de Hick) estabelece que a latência de decisão e o *reaction time* de um indivíduo são expressos por uma função logarítmica da quantidade e complexidade das opções apresentadas. No âmbito de *Interaction Design* e *User Experience* (UX), o princípio demonstra que a ampliação do número de escolhas simultâneas em uma interface impõe uma carga de processamento cognitivo proporcionalmente superior, postergando a tomada de ação ou resultando em paralisia decisória.

A formulação matemática clássica é dada por:

$$T = b \cdot \log_2(n + 1)$$

Em que $T$ representa o *reaction time* total, $n$ corresponde ao número de estímulos ou alternativas equiprováveis, e $b$ constitui uma constante empírica associada ao tempo de processamento cognitivo do indivíduo.

---

# 2. Fundamentação Teórica e Cognitiva

Desenvolvida pelos psicólogos William Edmund Hick (1952) e Ray Hyman (1953), a *Hick's Law* correlacionou os princípios da Teoria da Informação de Claude Shannon ao campo do processamento cognitivo humano. O modelo pressupõe que o cérebro realiza uma varredura hierárquica baseada em subdivisões sucessivas do espaço de busca (similar a um algoritmo de *binary search*): a cada iteração, o conjunto de escolhas é dividido ao meio até a seleção final da alternativa desejada.

Devido à sua natureza logarítmica, o acréscimo de opções em conjuntos reduzidos gera um impacto desproporcionalmente maior no esforço decisório do que o acréscimo em conjuntos já populosos (ex.: a alteração de 1 para 2 opções causa um salto de latência significativamente superior à variação de 10 para 11 opções).

Sob a ótica da neuropsicologia e da arquitetura de informação:
- **Working Memory Limitation**: A memória de trabalho humana possui capacidade restrita de armazenamento dinâmico. O excesso de elementos visuais obriga a retenção temporária de múltiplas alternativas, sobrecarregando os recursos do sistema central executivo.
- **Extraneous Cognitive Load**: Apresentar seleções desalinhadas ou excessivas injeta ruído visual e cognitivo (*extraneous load*), desviando o foco da tarefa primária do usuário (*germane load*).
- **Visual Search Strain**: Estruturas de menu densas e sem hierarquia forçam a transição do processamento pré-atentivo (automático e paralelo) para o processamento atento (serial e deliberado).

---

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

## Heurísticas Recomendadas

1. **Progressive Disclosure**: Em fluxos de alta complexidade, exponha informações de forma faseada. Exiba apenas seletores essenciais no estado inicial e adie a apresentação de opções avançadas para etapas subsequentes.
2. **Hierarchical Chunking**: Organize listas de opções em categorias e subcategorias lógicas. Converter um conjunto plano de 20 itens em 4 grupos principais contendo 5 itens transforma uma busca linear densa em uma navegação hierárquica de baixo custo cognitivo.
3. **Smart Defaults e Highlighting**: Reduza o número de escolhas ativas sugerindo alternativas recomendadas ou pré-selecionando estados de *default* inteligentes (ex.: enfatizar o plano de produto mais adequado à maioria dos perfis).
4. **Progressive Onboarding**: Evite apresentar a totalidade dos recursos do sistema no primeiro acesso. Isole a interface ao mínimo funcional necessário nos momentos iniciais (como a abordagem do *Slackbot*, que oculta recursos avançados até que a mecânica primária de mensagens seja dominada).
5. **Interface Minimalista em Fluxos Críticos**: Em telas com *high stakes* (como a *homepage* de motores de busca ou a confirmação de transações financeiras), elimine caminhos secundários para manter $n = 1$.

## Anti-padrões

- **Choice Paralysis**: Exibição de menus *drop-down* extensos, ordenações sem priorização lógica ou rodapés hipertrofiados com dezenas de links sem diferenciação de peso visual.
- **Over-simplification para Abstração**: Omitir rótulos ou simplificar elementos a ponto de gerar ambiguidade (*mystery meat navigation*). Remover identificadores textuais sob o pretexto de minimalismo obriga o usuário à adivinhação, elevando a latência de tomada de decisão.
- **Homogeneidade Visual de Opções**: Apresentar múltiplos componentes de ação (*Primary*, *Secondary*, *Tertiary*) com características visuais equivalentes (mesma cor, dimensão ou proeminência), anulando a hierarquia de tomada de decisão.

---

# 4. Métricas e Impacto em Produto

A aplicação criteriosa da *Hick's Law* gera otimizações mensuráveis no desempenho funcional de interfaces:

| Métrica | Impacto Esperado | Mecanismo de Ação |
| :--- | :--- | :--- |
| **Task Completion Time (TCT)** | Redução substancial | A contenção das opções por tela reduz diretamente o valor de $T$ na equação logarítmica. |
| **Conversion Rate** | Elevação | A eliminação de ruídos nos funis de conversão previne a desistência motivada por *decision fatigue*. |
| **Time to First Action (TTFA)** | Redução expressiva | A simplificação visual da tela de entrada diminui a latência de engajamento no *onboarding*. |
| **Error Rate / Misclicks** | Redução consistente | A atenuação da densidade de escolhas minimiza seleções acidentais por sobrecarga cognitiva. |

---

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

## Referências Cruzadas
- [[CognitiveLoad]] — A fundamentação sobre alocação e limites da memória de trabalho.
- [[ChoiceOverload]] — O fenômeno comportamental resultante do descumprimento contínuo da *Hick's Law*.
- [[ProgressiveDisclosure]] — Padrão arquitetural primário para gerenciamento do número de opções ativas.
- [[FittsLaw]] — Modelo complementar voltado à física do movimento e aquisição de alvos na interface.
- [[DohertyThreshold]] — Padrão de latência de resposta do sistema integrado ao tempo de reação humano.

## Fontes
- Hick, W. E. (1952). *On the rate of gain of information*. Quarterly Journal of Experimental Psychology, 4(1), 11-26.
- Hyman, R. (1953). *Stimulus information as a determinant of reaction time*. Journal of Experimental Psychology, 45(3), 188-196.
- Yablonski, J. (2020). *Laws of UX: Using Psychology to Design Better Products & Services*. O'Reilly Media.
- Shannon, C. E. (1948). *A Mathematical Theory of Communication*. Bell System Technical Journal, 27(3), 379–423.