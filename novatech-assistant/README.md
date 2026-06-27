# NovaTech Assistant

Assistente de atendimento interno da NovaTech, construído sobre Azure OpenAI + Azure AI Search.

## Stack

- **Backend:** TypeScript, Azure Functions v4
- **Busca vetorial:** Azure AI Search
- **LLM:** Azure OpenAI (GPT-4o)
- **Interface:** Microsoft Teams Bot + Painel Web (React)
- **Infraestrutura:** Bicep (Azure)
- **Testes:** Vitest

## Início rápido

```bash
npm install
npm run build
npm run test
```

## Estrutura

```
specs/          # Requisitos, planos e tasks por módulo (SDD)
skills/         # Skills para geração de artefatos com IA
prompts/        # System prompt versionado
src/            # Código-fonte
tests/          # Testes unitários, integração e e2e
infra/          # Infraestrutura como código (Bicep)
docs/           # ADRs, runbooks e onboarding
```

## Documentação

- [AGENTS.md](./AGENTS.md) — Regras para agentes de IA no projeto
- [docs/onboarding.md](./docs/onboarding.md) — Guia para novos membros
- [docs/adr/](./docs/adr/) — Architecture Decision Records
