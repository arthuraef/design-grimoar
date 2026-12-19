---
title: "Design Tokens"
slug: "design-tokens"
id: "design-tokens-04-01"
domain: "04-design-systems"
subdomain: "tokens-and-variables"
status: "canonical"
version: "1.0.0"
created_at: "2026-11-06T00:00:00Z"
updated_at: "2026-11-06T00:00:00Z"
summary: "Design tokens são abstrações semânticas e agnósticas de plataforma que substituem valores visuais estáticos por nomes codificados reutilizáveis, atuando como a única fonte de verdade de um design system."
tags:
  - "design-tokens"
  - "design-systems"
  - "architecture"
  - "designops"
aliases:
  - "Tokens de Design"
  - "UI Tokens"
academic_anchors:
  - "Curtis, Nathan (2016) - Design Tokens in Design Systems"
  - "W3C Design Tokens Community Group (2023) - Design Tokens Format Module Specification"
audit:
  status: "APPROVED"
  auditor: "academic-auditor-v1"
  audited_at: "2026-11-06T00:00:00Z"
  academic_anchor_added: []
sources:
  - title: "Material Design 3 - Design Tokens Overview"
    url: "https://m3.material.io/foundations/design-tokens/overview"
    type: "article"
    accessed_at: "2026-11-06"
cross_references:
  - "[[DesignSystems]]"
  - "[[SingleSourceOfTruth]]"
  - "[[ThemeSwitching]]"
  - "[[AtomicDesign]]"
---

# 1. Definição Canônica

*Design Tokens* (tokens de design) são as menores decisões atômicas de estilo de um *Design System*, expressas como pares de chave-valor agnósticos de tecnologia. Eles substituem *hardcoded values* (como códigos hexadecimais de cor, escalas tipográficas em pixels ou dimensões de espaçamento) por identificadores semânticos padronizados. 

Em uma arquitetura de software e interface moderna, os *design tokens* operam como o contrato fundamental entre design e engenharia, garantindo que alterações visuais e comportamentais se propaguem de forma automatizada por todas as plataformas suportadas (Web, Android, iOS, sistemas embarcados) a partir de uma *single source of truth*.

---

# 2. Fundamentação Teórica e Cognitiva

A arquitetura de *design tokens* fundamenta-se nos princípios de abstração de software e desacoplamento de contexto. Em vez de vincular diretamente uma propriedade de interface a um valor absoluto, introduz-se uma camada de indireção lógica baseada em intent (intenção de uso).

### Taxonomia e Hierarquia de Tokens

O modelo escalável de *design tokens* estrutura-se em três classes hierárquicas principais:

1. **Reference Tokens (ou Global Tokens):** Representam os valores brutos ou opções base disponíveis no ecossistema de marca. Não possuem contexto semântico de aplicação.
   * *Exemplo:* `md.ref.palette.secondary90` $\rightarrow$ `#E8DEF8`
2. **System Tokens (ou Semantic Tokens):** Atribuem um papel ou propósito semântico às escolhas visuais, desconectando o uso direto do valor literal. É a camada onde ocorre o *theming* e o mapeamento de acessibilidade.
   * *Exemplo:* `md.sys.color.secondary-container` $\rightarrow$ `md.ref.palette.secondary90`
3. **Component Tokens:** Mapeiam propriedades específicas atribuídas exclusivamente aos elementos constitutivos de um componente e seus estados (ex: *enabled*, *hover*, *disabled*).
   * *Exemplo:* `md.comp.fab.primary.container.color` $\rightarrow$ `md.sys.color.secondary-container`

```
[ Value / Literal ] ──> [ Reference Token ] ──> [ System Token ] ──> [ Component Token ]
    (#E8DEF8)           (ref.palette.sec90)    (sys.color.sec-ctn)    (comp.fab.color)
```

### Contextos e Resolução Condicional

Os *design tokens* suportam interpolação dinâmica por meio de *contexts* (ambientes ou condições operacionais). Um *system token* pode resolver para diferentes *reference tokens* dependendo de tags contextuais, tais como:

* **Theme Context:** Alternância entre *light mode* e *dark mode*.
* **Accessibility Context:** Ajustes para *high contrast* ou escalas tipográficas adaptativas.
* **Layout Density:** Variação de tamanhos e espaçamentos para múltiplos *form factors* (desktop, mobile, wearables).
* **Directionality:** Suporte bidirecional para escrita LTR (*Left-to-Right*) e RTL (*Right-to-Left*).

---

# 3. Gramática de Aplicação Prática (Heurísticas e Anti-padrões)

### Nomenclatura Sistêmica Padronizada

A estrutura de nomes de um token deve seguir uma sintaxe estrita delimitada por pontos ou hífenes, progredindo da informação genérica para o papel específico:

$$\text{[Namespace]} . \text{[Class]} . \text{[Category]} . \text{[Role/Element]} . \text{[State/Variant]}$$

* **Namespace:** Identificador do sistema de design (ex: `md` para Material Design).
* **Class:** Tipo estrutural (`ref`, `sys`, `comp`).
* **Category:** Domínio do estilo (`color`, `typescale`, `elevation`, `spacing`).
* **Role/Element:** Função na interface (`primary-container`, `label-text`).
* **State/Variant:** Condição interativa (`hover`, `disabled`, `focused`).

### Heurísticas de Implementação

* **Indireção Obrigatória:** *Component tokens* devem referenciar obrigatoriamente *system tokens*, e nunca valores literais brutos.
* **Agnosticism de Plataforma:** Tokens devem ser armazenados em formatos neutros (como JSON ou YAML) e convertidos via ferramentas de *build* (como Style Dictionary) em variáveis CSS, tokens de Jetpack Compose, arquivos Swift/UIKit ou XML.
* **Consistência de Handoff:** Designers e engenheiros devem utilizar exatamente a mesma chave sintática no arquivo de *design* (ex: Figma) e na base de código.

### Anti-padrões

* **Literal Leakage (Vazamento de Valor Literal):** Definir tokens semânticos contendo o nome do valor físico (ex: usar `sys.color.purple-light` em vez de `sys.color.secondary-container`). Isso impede a inversão de cores em *dark mode*.
* **Bypassing Tokens (Hardcoding):** Inserir valores hexadecimais ou pixels diretamente no código de componentes do produto final, quebrando a rastreabilidade da *single source of truth*.
* **Over-tokenization:** Criar *component tokens* redundantes para cada elemento sem reutilizar a camada de *system tokens*, resultando em sobrecarga de manutenção.

---

# 4. Métricas e Impacto em Produto

A adoção disciplinada de *design tokens* afeta diretamente a eficiência operacional de equipes de produto e a qualidade técnica dos artefatos entregues:

* **Time-to-Market de Redesign/Rebranding:** Redução drástica no tempo necessário para aplicar atualizações visuais em grande escala, reduzindo intervenções manuais no código de semanas para horas.
* **Redução de Tech Debt:** Eliminação de duplicações de valores de cor e inconsistências de fontes no código-fonte por meio da auditoria de *hardcoded values*.
* **Paridade Cross-platform:** Taxa de sincronização visual próxima de 100% entre aplicações web e nativas mobile.
* **Eficiência no Handoff (DesignOps):** Diminuição expressiva de ruídos de comunicação entre designers e engenheiros durante o ciclo de inspeção de especificações (*specs*).

---

# 5. Referências Cruzadas ([[WikiLinks]]) e Fontes

* [[DesignSystems]] — Arquitetura global e ecossistemas de componentes reusáveis.
* [[SingleSourceOfTruth]] — Princípio de centralização de decisões de estilo e código.
* [[ThemeSwitching]] — Mecanismo de resolução contextual de tokens em tempo de execução.
* [[AtomicDesign]] — Metodologia estrutural que fundamenta a divisão atômica de propriedades visuais.

### Fontes Primárias
* Google Material Design 3. *Design Tokens Overview*. Disponível em: <https://m3.material.io/foundations/design-tokens/overview>. Acesso em: 06 nov. 2026.
* Curtis, Nathan (2016). *Tokens in Design Systems*. EightShapes Publication.
* W3C Design Tokens Community Group (2023). *Design Tokens Format Module Specification*. W3C Draft Report.