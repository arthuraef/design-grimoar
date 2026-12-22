---
title: "User Interview"
slug: "user-interview"
id: "user-interview-02-01"
domain: "02-ux-interaction-design"
subdomain: "user-research-methods"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Método qualitativo e atitudinal de pesquisa em UX no qual um facilitador faz perguntas a participantes para investigar modelos mentais, motivações, necessidades e experiências autorrelatadas."
tags:
  - "user-research"
  - "qualitative-research"
  - "discovery"
  - "attitudinal-methods"
  - "user-interview"
aliases:
  - "In-Depth Interview"
  - "Semi-Structured Interview"
  - "Entrevista de Usuário"
academic_anchors:
  - "Portigal, S. (2013) - Interviewing Users: How to Uncover Compelling Insights"
  - "Nielsen Norman Group (2023) - User Interviews: How, When, and Why to Conduct Them"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added: []
sources:
  - title: "User Interviews: How, When, and Why to Conduct Them"
    url: "https://www.nngroup.com/articles/user-interviews/"
    type: "article"
    accessed_at: "2026-11-06"
cross_references:
  - "[[UsabilityTesting]]"
  - "[[MentalModels]]"
  - "[[EmpathyMapping]]"
  - "[[CustomerJourneyMapping]]"
  - "[[SocialDesirabilityBias]]"
---

# 1. Definição Canônica

Uma **User Interview** (traduzida para o português como entrevista de usuário) é um método de pesquisa qualitativa e atitudinal no qual um facilitador formula perguntas estruturadas ou semiestruturadas a um participante para investigar suas experiências, percepções, necessidades e motivações. Utilizada predominantemente na *discovery phase* do desenvolvimento de produtos digitais ou na etapa *Empathize* do *design-thinking model*, a técnica foca na extração de dados qualitativos sem a presença ou manipulação direta de interfaces funcionais ou protótipos.

Diferente do *Usability Testing*, cujo objetivo é avaliar o desempenho comportamental e a eficácia de uma solução de design específica por meio da observação direta, a *User Interview* almeja a geração de novo conhecimento amplo sobre os *mental models* dos usuários, delimitando seus pontos de dor (*pain points*) e suas dinâmicas de uso no mundo real.

# 2. Fundamentação Teórica e Cognitiva

A *User Interview* apoia-se em pilares da psicologia cognitiva e da sociologia aplicadas ao design de interação:

*   **Dados Atitudinais vs. Dados Comportamentais**: O método coleta exclusivamente o comportamento autorrelatado (*reported behavior*), refletindo o que os usuários afirmam fazer ou sentir, em contraste com a observação direta das suas ações reais.
*   **Recuperação da Memória Episódica**: A eficácia da coleta de dados depende de como o cérebro humano acessa a memória funcional. Perguntas genéricas ativam memórias semânticas propensas a racionalizações. Por sua vez, o questionamento baseado em eventos específicos (ex: "conte-me sobre a última vez em que...") aciona a memória episódica, gerando relatos mais detalhados e fidedignos.
*   **Social-Desirability Bias**: É o viés cognitivo pelo qual os participantes tendem a responder de maneira a atender às expectativas percebidas do entrevistador ou a se conformar a normas sociais, ocultando falhas ou exagerando comportamentos positivos.
*   **Rapport e Segurança Psicológica**: A dinâmica verbal e não verbal durante a entrevista modifica o estado emocional do participante. Mecanismos de escuta ativa (espelhamento, tom de voz neutro, confirmações não avaliativas) reduzem a ansiedade, minimizando respostas defensivas ou superficiais.

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

## Estrutura de Execução

1.  **Definição dos Objetivos de Pesquisa (*Research Goals*)**: Determinar com clareza quais hipóteses ou lacunas de conhecimento o estudo pretende responder, evitando escopos excessivamente genéricos.
2.  **Construção do Guia (*Interview Guide*)**: Desenvolver um roteiro composto por perguntas abertas primárias e perguntas de aprofundamento (*follow-up questions* e *probing questions*), mantendo flexibilidade na sequência de aplicação.
3.  **Estudo Piloto (*Piloting*)**: Testar o roteiro previamente para identificar termos ambíguos, validar a fluidez da conversa e calibrar o tempo de duração.
4.  **Abertura e Warm-up**: Explicar a finalidade do estudo, garantir o consentimento informado, estabelecer um ritmo de fala pausado e iniciar com perguntas simples e neutras para reduzir o estresse do participante.
5.  **Construção de Rapport**: Empregar sinais não verbais (contato visual constante, acenos de cabeça) e verbais (confirmações neutras como "compreendo" ou "certo") sem emitir julgamentos de valor ou opiniões pessoais.
6.  **Aprofundamento e Probing**: Utilizar perguntas de sondagem não induzidas ("Por que isso é importante para você?", "Como você se sentiu nessa situação?") para explorar a raiz dos comportamentos descritos.

## Triangulação de Métodos

A *User Interview* atua de forma complementar a outras metodologias de UX:
*   **Antes de um *Usability Testing***: Fornece contexto sobre a bagagem e expectativas do usuário sem comprometer o teste com *priming* prévio.
*   **Em conjunto com *Field Studies***: Serve como etapa prévia para mapear o contexto de trabalho ou etapa posterior para esclarecer comportamentos atípicos observados no campo.
*   **Integrada a *Diary Studies***: Atua no alinhamento inicial da amostragem e no fechamento analítico para aprofundar os registros feitos pelos usuários ao longo do tempo.

## Anti-padrões (Anti-patterns)

*   **Perguntas Indutivas (*Leading Questions*)**: Formular questões que sugerem uma resposta esperada (ex: "Você não acha essa funcionalidade difícil?"), comprometendo a validade interna dos dados.
*   **Perguntas de Julgamento**: Fazer indagações que pressupõem capacidades ou hábitos (ex: "Qual foi o último livro técnico que você leu?"), gerando desconforto e ativando o *social-desirability bias*.
*   **Confusão com Validação de Protótipos**: Apresentar telas ou interfaces durante uma entrevista de exploração, desvirtuando o foco da coleta atitudinal para a avaliação de usabilidade.
*   **Entrevista como Sessão de Vendas**: Tentar convencer o participante das qualidades de um produto ou justificar escolhas de design em resposta a críticas levantadas.

# 4. Métricas e Impacto em Produto

Por se tratar de um método qualitativo primário, as métricas de sucesso da *User Interview* refletem a eficácia do processo de extração e o impacto estratégico nos artefatos de produto, e não métricas estatísticas quantitativas.

*   **Saturação Teórica (*Theoretical Saturation*)**: Ponto da amostragem em que entrevistas adicionais deixam de revelar novos temas, *pain points* ou categorias de análise significativos.
*   **Geração de Artefatos de UX**: A robustez dos dados coletados é medida diretamente pela qualidade de insumos gerados para *User-Need Statements*, *Empathy Maps*, *Personas* e *Customer-Journey Maps*.
*   **Redução de Risco em Discovery**: Mitigação da alocação de recursos de engenharia em hipóteses não validadas, direcionando o *product backlog* para necessidades reais demonstradas pelos usuários.

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

*   [[UsabilityTesting]]
*   [[MentalModels]]
*   [[EmpathyMapping]]
*   [[CustomerJourneyMapping]]
*   [[SocialDesirabilityBias]]

## Fontes
*   NIELSEN NORMAN GROUP. *User Interviews: How, When, and Why to Conduct Them*. Disponível em: <https://www.nngroup.com/articles/user-interviews/>. Acesso em: 06 nov. 2026.
*   PORTIGAL, Steve. *Interviewing Users: How to Uncover Compelling Insights*. Brooklyn: Rosenfeld Media, 2013.