# Design Grimoar
https://arthuraef.github.io/design-grimoar/

> *Tratado canônico e cartografia epistemológica do Product Design, UX e Sistemas Digitais.*

<br>

> 🕯️ &nbsp; *O design não habita a camada decorativa do artefato; constitui a estrutura silenciosa através da qual a mente humana compreende o mundo. O Grimoar existe para destilar a prática dispersa da indústria em um monumento vivo de rigor, ciência e método.*

<br>

---

<br>

### 📓 &nbsp; I. Manifesto Curatorial

O **Design Grimoar** é uma referência de design em formato de redação com editor: a IA rascunha a partir de fontes ancoradas, Arthur pauta, escreve a nota do curador, revisa e publica via PR. 

Em uma indústria frequentemente seduzida pelo efêmero, este compêndio resgata as âncoras cognitivas, visuais e sistêmicas da profissão — da psicologia ecológica da percepção à engenharia de *design tokens*. Cada conceito é investigado não como uma convenção passageira, mas como um teorema formal derivado da cognição humana e da computação aplicada.

> ◽️ &nbsp; **Diretriz de Nomenclatura**  
> Todos os termos técnicos, *frameworks* e conceitos da indústria são mantidos estritamente em seu idioma original (*English*). A tradução para o Português do Brasil ocorre no máximo uma única vez, na sentença de abertura do verbete, estritamente para contextualização inicial.

<br>

---

<br>

### ◽️ &nbsp; II. Taxonomia Canônica

A cartografia do Grimoar organiza o conhecimento do ofício em seis domínios fundamentais, dispostos em progressão da mente humana à esteira de entrega técnica.

<br>

| Código | Domínio | Escopo Epistemológico | Âncoras Canônicas |
| :--- | :--- | :--- | :--- |
| `01` | **Psicologia Cognitiva** | Teoria da carga cognitiva, modelos mentais, vieses heurísticos e percepção visual | *Sweller, Gestalt, Kahneman, Miller* |
| `02` | **UX & Interaction Design** | *Affordances*, *signifiers*, arquitetura de informação e gramática de interação | *Norman, Gibson, Nielsen, ISO 9241* |
| `03` | **UI & Visual Design** | Tipografia editorial, sistemas de malha, contraste perceptual e teoria da cor | *Bringhurst, Tschichold, WCAG 2.2, Itten* |
| `04` | **Design Systems** | *Design tokens*, contratos de componentes, acessibilidade e governança de escala | *Frost, Curtis, W3C DTCG* |
| `05` | **Product Design Strategy** | Enquadramento de problemas (*problem framing*), *discovery* contínuo e hipóteses de valor | *Torres, Cagan, Rumelt, Christensen* |
| `06` | **DesignOps & Engineering** | *Handoff* determinístico, automação de esteiras, ferramentas e conformidade | *Fessenden, Malewicz, DORA* |

<br>

---

<br>

### 🪶 &nbsp; III. Anatomia de um Verbete

Cada verbete novo responde a uma pergunta da pauta de Arthur, escrito só a partir de afirmações ancoradas em trechos das fontes, e validado deterministicamente via `Zod`. As sete seções de decisão, sem número:

> **Em essência** · **Quando usar, quando não usar** · **Exemplo: certo × errado** · **Força da evidência** (experimental, heurística ou convenção) · **Confusões comuns** · **Fontes** ligadas às afirmações · **Nota do curador** (texto de Arthur — sem ela, nada publica).

Métricas e impacto só entram com evidência citada. Verbete antigo no formato anterior convive até ser reescrito pela pauta.

<br>

---

<br>

### ▫️ &nbsp; IV. Arquitetura da Redação

Uma rodada por dia, lote de 1, teto de 3 PRs aguardando revisão. Domínios 03–07 congelados até a prova de formato com 10 verbetes de cognição + interação.

```
  Pauta de Arthur (pergunta + fontes + nota do curador)
        ▼
  1. Ingestão somente-leitura → fontes guardadas no staging
        ▼
  2. Afirmações ancoradas (trecho literal de cada fonte)
        ▼
  3. Redação só das afirmações (formato de decisão)
        ▼
  4. Verificação: trecho na fonte + DOI no Crossref + título
     = pauta (código) e fato sem apoio (2º LLM) — só aprova/reprova
        ▼
  5. PR verbete/<slug> → Arthur revisa → merge publica
```

<br>

> ◽️ &nbsp; **Front-end Oficial & Leitura Notion-like**  
> Hospedado no **GitHub Pages**, o front-end adota uma estética minimalista inspirada no Notion: tipografia sem serifa limpa (*Inter*), largura de leitura centralizada, blocos com respiro, ausência de bordas pesadas, resolução automática de `[[WikiLinks]]` e suporte nativo a Dark/Light Mode com chaveamento manual no cabeçalho.

<br>

> ◽️ &nbsp; **Princípio do Isolamento Epistemológico**  
> Redação e verificação usam *prompts* e chamadas independentes; quem confere trecho, DOI e título é o código, não a opinião de um modelo. Rascunho por IA, revisado por Arthur — sem selo de revisão acadêmica.

<br>

---

<br>

### 🕯️ &nbsp; V. Operação

```bash
# Instalação das dependências do orquestrador
npm install

# Execução da suíte completa de verificação determinística
npm test

# Inicialização do orquestrador DeepSeek Harness
npm start

# Visualização local do front-end Notion-like
npm run dev:docs

# Compilação do site estático (Astro SSG para GitHub Pages)
npm run build:docs
```

<br>

---

<br>

> ◽️ &nbsp; *Design Grimoar — Preservado sob licença canônica. Curadoria permanente para a eternidade do ofício.*
