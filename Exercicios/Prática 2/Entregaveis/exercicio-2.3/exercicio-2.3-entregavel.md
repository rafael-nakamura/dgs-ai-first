# Exercício 2.3 — Definição de Estratégia de Skills do Projeto

**Papel:** Desenvolvedor Pleno
**Data:** 2026-06-26
**Ferramentas:** Claude (chat) para definição da árvore de skills + GitHub Copilot para criação do SKILL.md Foundation
**Entregáveis:** Árvore de skills · mapeamento de criação/consumo · SKILL.md Foundation (`typescript-conventions.md`)

---

## Conexão com os exercícios anteriores

O exercício 2.1 definiu os MCP servers e as permissões que os agentes terão ao acessar o repositório e os serviços Azure. O exercício 2.2 mostrou, na prática, que o Copilot gera código com anti-padrões previsíveis — `console.log`, `authLevel: 'anonymous'`, catch genérico retornando 500 — mesmo com um `AGENTS.md` básico presente. A estratégia de skills deste exercício fecha esse ciclo: as skills encapsulam os padrões que o AGENTS.md descreve em alto nível, tornando-os acionáveis para geração de código consistente.

A skill Foundation `typescript-conventions` é o pré-requisito de todas as outras: a skill `azure-functions-endpoint` (Domain) e `create-rag-endpoint` (Artifact) só fazem sentido se o código que geram estiver no TypeScript correto do projeto.

---

## Etapa 1 — Definição da árvore de skills (Claude chat)

### Prompt utilizado no Claude

> Preciso definir a estratégia de skills para o projeto NovaTech Assistant no repositório `db1/novatech-assistant`. O projeto usa TypeScript com Azure Functions v4, Azure AI Search, Azure OpenAI (GPT-4o), pino para logging, Zod para validação, e Vitest para testes. A estrutura do repositório segue a hierarquia `/skills/foundation/`, `/skills/domain/`, `/skills/artifact/` (Anexo C).
>
> Os artefatos repetidos no projeto são: endpoints Azure Functions com padrão RAG, testes de integração para endpoints, componentes React para o painel web, documentação técnica de endpoints, e specs de produto (template SDD).
>
> Para cada skill defina: nome (slug), frase-ativação (como um agente reconheceria que deve carregar esta skill), quem cria (qual papel), quem consome (papel + ferramenta), e frequência estimada de uso.
>
> Restrições:
> - Skills na hierarquia Foundation → Domain → Artifact.
> - Não criar skills que ninguém usaria — cada uma deve ter pelo menos um consumer identificável.
> - Criação/consumo deve ser multi-papel (não apenas devs).
> - Frequência deve ser honesta: não marcar tudo como "alta".

### Iteração com o Claude

**Primeira versão** incluía uma skill `adr-template` no nível Foundation, sem consumer claro no Copilot. Pedi revisão:

**Prompt de refinamento:**

> A skill `adr-template` está no Foundation mas ADRs são escritos pelo Tech Lead e Product Specialist usando Claude — não pelo Copilot. Ela pertence ao nível Artifact e quem a consome é o Claude via prompt do Tech Lead, não o Copilot. Também sinto falta de uma skill Foundation para configuração de ambiente e variáveis de ambiente — o Copilot tende a hardcodar valores no exercício 2.2.

**Ajuste aplicado:**
- `adr-template` movida para `/skills/artifact/` com consumer = Tech Lead (Claude)
- Adicionada `env-config` em Foundation (cobre variáveis de ambiente, keyVault, sem hardcode)
- `project-structure` simplificada — sobreposição removida

---

### Árvore de skills — versão final

```
skills/
├── foundation/                         # Convenções globais (base de todas as outras)
│   ├── typescript-conventions.md       # Strict mode, naming, imports, path aliases
│   ├── error-handling.md               # Custom errors, retry, logging com pino
│   ├── env-config.md                   # Variáveis de ambiente, KeyVault, sem hardcode
│   └── project-structure.md            # Folders, módulos, barrel exports
│
├── domain/                             # Padrões por camada
│   ├── azure-functions-endpoint.md     # HTTP trigger, Zod, response-builder, authLevel
│   ├── azure-ai-search-integration.md  # Query vetorial, embedding, filtros de vigência
│   ├── react-components.md             # Componentes do painel web (React + TypeScript)
│   └── testing-patterns.md             # Vitest, msw, factories, fixtures
│
└── artifact/                           # Receitas completas de geração
    ├── create-rag-endpoint.md          # Receita: endpoint RAG completo (validator+handler+response-builder)
    ├── create-integration-test.md      # Receita: teste de integração para endpoint
    ├── create-react-card.md            # Receita: card de resposta para o painel web
    └── create-adr.md                   # Receita: novo ADR (cria Tech Lead via Claude)
```

---

### Mapeamento de criação e consumo por papel

| Skill | Frase-ativação (como o agente reconhece) | Quem cria | Quem consome | Agentes | Frequência |
|-------|------------------------------------------|-----------|--------------|---------|-----------|
| `typescript-conventions` | "gere código TypeScript seguindo os padrões do projeto" | Tech Lead | Dev Pleno, Dev Sênior | Copilot, Claude Code | Alta — toda geração de código |
| `error-handling` | "implemente tratamento de erros para…" / "adicione retry a…" | Tech Lead | Dev Pleno, Dev Sênior | Copilot | Alta |
| `env-config` | "leia configuração de ambiente" / "acesse chave do KeyVault" | Tech Lead | Dev Pleno, Dev Sênior | Copilot | Média |
| `project-structure` | "crie um novo módulo em…" / "onde colocar o arquivo…" | Tech Lead | Dev Pleno, Dev Sênior, QA | Copilot | Média |
| `azure-functions-endpoint` | "crie um endpoint Azure Function para…" | Dev Sênior | Dev Pleno | Copilot | Alta — cada novo endpoint |
| `azure-ai-search-integration` | "implemente busca vetorial com Azure AI Search" | Dev Sênior | Dev Pleno | Copilot | Média — pipeline + query |
| `react-components` | "crie um componente React para o painel web" | Dev Pleno | Dev Pleno | Copilot | Média |
| `testing-patterns` | "escreva testes para…" / "como testar este módulo" | QA | Dev Pleno, Dev Sênior, QA | Copilot, Claude | Alta |
| `create-rag-endpoint` | "crie um novo endpoint RAG completo" | Tech Lead | Dev Pleno, Dev Sênior | Copilot | Média — cada novo endpoint RAG |
| `create-integration-test` | "crie um teste de integração para o endpoint…" | QA | Dev Pleno, Dev Sênior, QA | Copilot | Alta |
| `create-react-card` | "crie um card de resposta no painel web" | Dev Pleno | Dev Pleno | Copilot | Baixa — painel limitado |
| `create-adr` | "documente esta decisão técnica como ADR" | Tech Lead | Tech Lead, Dev Sênior | Claude | Baixa — decisões pontuais |

**Observação sobre multi-papel:** O QA cria e consome `testing-patterns` e `create-integration-test`. O Tech Lead é criador das skills Foundation e da `create-rag-endpoint`. O PS não consome skills via Copilot — seus artefatos (specs SDD) são gerados no Claude Cowork com prompts estruturados. A `create-adr` é consumida pelo Tech Lead via Claude, não via Copilot.

---

### Justificativa da skill Foundation mais importante

**`typescript-conventions` é a base de todas as outras porque:**

1. Toda skill Domain e Artifact assume que o código gerado está no TypeScript correto do projeto (strict mode, path aliases, ES modules). Se esta skill não estiver carregada, as outras geram código que não compila.
2. Os anti-padrões do Copilot identificados no exercício 2.2 (`console.log`, `as any`, `authLevel: 'anonymous'`, falta de tipos explícitos) são todos cobertos por esta skill.
3. É a skill que mais reduz o delta entre v0 (output bruto do Copilot) e v1 (código que passa no code review).

---

## Etapa 2 — Criação do SKILL.md Foundation com GitHub Copilot

### Contexto do Copilot

Ambiente: VS Code com GitHub Copilot (Agent mode). Arquivos presentes no repositório como contexto:
- `AGENTS.md` (versão do Tech Lead do exercício 2.1 TL)
- `tsconfig.json` com `strict: true`, `paths`, `module: "ES2022"`
- `src/functions/query/handler.ts` e `validator.ts` (código do exercício 2.2)

**Prompt dado ao Copilot (Agent mode, arquivo novo `skills/foundation/typescript-conventions.md`):**

> Create a SKILL.md file for TypeScript conventions in this project. It should be used by GitHub Copilot to generate consistent TypeScript code. Include:
> - When to load this skill (activation context)
> - Prescriptive rules (MUST / MUST NOT) for TypeScript in this project
> - DO/DON'T examples with real code from this codebase
> - Anti-patterns that AI code generators commonly produce in TypeScript
>
> Base the rules on the existing tsconfig.json, AGENTS.md, and the code in src/functions/query/.

### Output inicial do Copilot (v0) — problemas identificados

O Copilot gerou uma estrutura razoável mas com 4 problemas:

1. **Anti-padrões genéricos:** Listou `any` e `console.log` mas sem código de exemplo — texto vago como "avoid using any types". Sem DO/DON'T, o Copilot não tem referência concreta.

2. **Ausência de path aliases:** O `tsconfig.json` define `@/` como alias para `src/`. O Copilot ignorou isso e não incluiu nenhuma regra sobre imports relativos vs path aliases.

3. **Sem referência ao pino:** Logging é um padrão crítico (identificado no exercício 2.2) e não apareceu na skill Foundation — foi deixado para a skill `error-handling`. A separação faz sentido conceitualmente, mas a regra "NUNCA usar console.log" deveria estar na Foundation pois afeta toda geração de código.

4. **Regras vagas sobre exports:** "Use named exports" sem especificar o padrão de barrel exports do projeto nem onde `index.ts` se aplica.

**Prompt de refinamento:**

> The anti-patterns section is too generic. Each anti-pattern must have a DON'T code block showing exactly what Copilot would generate incorrectly, and a DO block showing the correct version. Also: add a rule about path aliases (@ prefix from tsconfig), add "never use console.log" to the MUST NOT section even though logging is handled by pino — the rule belongs here because it affects every file. Fix the exports section to show the barrel export pattern for this project.

### Iteração documentada

**Problema 1 — Anti-padrões sem código:** O Copilot gerou `as any` como "DON'T" mas o exemplo era trivial (`const x: any = ...`). Substituí pelo padrão real que aparece em chamadas de serviço Azure não tipadas — ver seção "Anti-padrões" abaixo.

**Problema 2 — Path aliases:** O Copilot adicionou a regra mas o exemplo mostrava `import { logger } from '../../shared/logger'` no DO block. Corrigi para `import { logger } from '@/shared/logger'` — o alias exato do `tsconfig.json` do projeto.

**Problema 3 — console.log:** Aceito na segunda tentativa sem ajuste.

**Problema 4 — Barrel exports:** O Copilot gerou um exemplo de `index.ts` que re-exportava tudo com `export * from`. Corrigi para exports nomeados explícitos, porque `export *` expõe símbolos internos que não fazem parte da API pública do módulo.

---

### SKILL.md final (`skills/foundation/typescript-conventions.md`)

O arquivo completo está em `novatech-assistant/skills/foundation/typescript-conventions.md` — conteúdo abaixo.

---

## Etapa 3 — Critérios de maturidade de uma skill

Uma skill está madura para uso pelo time quando:

| Critério | Como verificar |
|----------|---------------|
| Reduz delta v0→v1 | Copilot com skill gera < 2 problemas de code review que seriam bloqueantes |
| Exemplos de código compilam | Copiar DO blocks no projeto → `tsc --noEmit` passa sem erros |
| Anti-padrões são reconhecíveis | Dev Pleno lê o DON'T e reconhece: "sim, já vi o Copilot gerar isso" |
| Não conflita com AGENTS.md | Regras da skill são superconjunto das regras do AGENTS.md, nunca contradição |
| Testada por ao menos 1 paper diferente do autor | Outro dev usa a skill sem explicação do autor e gera código aceitável |

---

## Resumo dos entregáveis

| Artefato | Localização no repositório | Status |
|----------|---------------------------|--------|
| Árvore de skills | Este documento, Etapa 1 | ✅ 12 skills mapeadas em 3 níveis |
| Mapeamento criação/consumo | Este documento, tabela Etapa 1 | ✅ Multi-papel (TL, Dev Sênior, Dev Pleno, QA) |
| `typescript-conventions.md` | `skills/foundation/typescript-conventions.md` | ✅ Gerado com Copilot, iterado 2x |
| Critérios de maturidade | Este documento, Etapa 3 | ✅ 5 critérios verificáveis |
