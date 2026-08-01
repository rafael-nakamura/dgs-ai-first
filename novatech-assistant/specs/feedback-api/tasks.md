# Tasks — Feedback API

**Status:** Aprovado
**Autor:** Dev (gerado com apoio do Claude Code / tlc-spec-driven)
**Aprovado por:** —
**Plan:** `specs/feedback-api/plan.md`

---

## Execution Plan

### Phase 1: Setup Cosmos DB (Sequential)

```
TASK-FEEDBACK-001 ──→ TASK-FEEDBACK-002
```

> Estas tasks são independentes do query endpoint e podem rodar em paralelo com qualquer fase daquele módulo.

---

## Task Breakdown — Feedback API

---

### TASK-FEEDBACK-001 — Adicionar dependência Cosmos DB e criar client

**O quê:** Instalar `@azure/cosmos`, adicionar variáveis de ambiente necessárias no schema de config e criar o client singleton.

**Onde:**
- `package.json` (modificar — adicionar `@azure/cosmos`)
- `src/shared/config.ts` (modificar — adicionar 4 novas env vars)
- `src/shared/cosmos-client.ts` (arquivo novo)

**Tamanho:** P (< 2h)

**Dependências:** Nenhuma

**Critérios de aceite:**

- [x] `@azure/cosmos` adicionado em `dependencies` no `package.json` (versão `^4.0.0`)
- [x] `src/shared/config.ts` inclui validação Zod para: `COSMOS_ENDPOINT` (url), `COSMOS_KEY` (string), `COSMOS_DATABASE_NAME` (string), `COSMOS_FEEDBACK_CONTAINER` (string)
- [x] `src/shared/cosmos-client.ts` exporta `cosmosClient` (instância de `CosmosClient`) e `getFeedbackContainer(): Container` (lazy singleton que retorna o container configurado)
- [ ] `npm run build` conclui sem erros de tipo TypeScript — **não executado**: `npm install` está bloqueado por um pin pré-existente e não relacionado (`@azure/openai@^1.0.0`, que não existe no registry; o código já usa o pacote `openai` diretamente em `completion.ts`). `npx tsc --noEmit` confirma que `cosmos-client.ts` só falha por falta do módulo físico `@azure/cosmos` (não instalado neste ambiente) — sem erros de tipo no código em si.
- [x] Testes de unidade verificam que `getFeedbackContainer` usa as env vars corretas (mock do CosmosClient) — `tests/unit/cosmos-client.test.ts`

**Gate:** `npm run build` — pendente de reexecução assim que a dependência `@azure/openai` for corrigida/removida do `package.json` (fora do escopo deste code review).

---

### TASK-FEEDBACK-002 — Implementar persistência de feedback no Cosmos DB

**O quê:** Conectar o handler de feedback ao Cosmos DB, substituindo o placeholder atual por gravação real do documento.

**Onde:** `src/functions/feedback/handler.ts` (modificar)

**Tamanho:** M (2–4h)

**Dependências:** TASK-FEEDBACK-001

**Reutiliza:**
- `src/shared/cosmos-client.ts` — `getFeedbackContainer`
- `src/shared/errors.ts` — `UpstreamError`
- `src/functions/feedback/validator.ts` — já implementado

**Critérios de aceite:**

- [x] Handler chama `getFeedbackContainer().items.create(doc)` onde `doc` contém: `id` (UUID via `crypto.randomUUID()`), `queryId`, `isCorrect`, `comment` (opcional), `createdAt` (ISO 8601)
- [x] Retorna status 201 com `{ id, recorded: true }` em sucesso
- [x] Em falha de conexão Cosmos DB: loga o erro (via `logger`/pino, nunca `console.log`) e retorna 502 com `{ error: "Erro ao registrar feedback" }`
- [x] Em `ValidationError`: retorna 400 (comportamento já existente preservado — agora efetivamente exercitado, pois o handler passou a chamar `validateRequest`)
- [x] Testes unitários com mock do `getFeedbackContainer`: sucesso de persistência, falha de conexão → 502, body inválido → 400 — `tests/unit/feedback-handler.test.ts` (3 testes, todos passando)
- [ ] `npm run test:coverage` passa com ≥ 80% linhas/funções no handler de feedback — **não medido**: `npm install` está bloqueado pelo pin pré-existente `@azure/openai@^1.0.0` (ver TASK-FEEDBACK-001). `npx vitest run` isolado nos novos arquivos de teste passa (6/6 testes), mas o relatório de cobertura do projeto não pôde ser gerado.

**Gate:** `npm run test:coverage` — pendente pelo mesmo motivo acima.

---

## Status de Implementação — 2026-08-01

Implementado a partir dos achados do code review (`Exercicios/Prática 3/Entregáveis/exercicio-3.2/Code-review-ia.md`): 10 violações do AGENTS.md, 4 problemas de segurança e 8 bugs potenciais identificados na primeira versão de `feedback/handler.ts` (gerada pelo Copilot, sem reaproveitar a infraestrutura já existente no projeto).

**Arquivos alterados:**
- `package.json` — adicionada dependência `@azure/cosmos@^4.0.0`
- `src/shared/config.ts` — adicionadas 4 env vars do Cosmos DB ao schema Zod central (`COSMOS_ENDPOINT`, `COSMOS_KEY`, `COSMOS_DATABASE_NAME`, `COSMOS_FEEDBACK_CONTAINER`)
- `src/shared/cosmos-client.ts` (novo) — client singleton + `getFeedbackContainer()` lazy
- `src/functions/feedback/handler.ts` — reescrito seguindo o padrão de `query/handler.ts`: usa `validateRequest` (Zod), `logger` (pino, sem dados pessoais nos logs), `withRetry` na chamada ao Cosmos DB, `UpstreamError`/`ValidationError` de `shared/errors.ts`, resposta `jsonBody` tipada (`FeedbackResponse`), e `authLevel: 'function'` + `route: 'feedback'` (fechando o gap de segurança do endpoint público)
- `tests/unit/cosmos-client.test.ts` e `tests/unit/feedback-handler.test.ts` (novos)

**Mudança de contrato:** o handler antigo persistia `rating`/`attendantEmail`, campos que não existiam em `shared/types.ts` nem em `feedback/validator.ts`. A nova implementação segue o contrato já estabelecido pelo time (`queryId`, `isCorrect`, `comment`) — `rating`/`attendantEmail` foram descontinuados, e com isso o vazamento de e-mail do atendente em log (achado S1) deixou de existir.

**Pendências conhecidas (fora do escopo deste review):** `npm install`/`npm run build`/`npm run test:coverage` não puderam ser executados de ponta a ponta neste ambiente devido a um pin pré-existente e não relacionado em `package.json` (`@azure/openai@^1.0.0`, versão inexistente no registry; o projeto já usa o pacote `openai` diretamente). Recomenda-se corrigir essa dependência em uma tarefa separada e então rodar os gates completos.

---

## Validation Tables

### Granularity Check

| Task | Escopo | Status |
|------|--------|--------|
| TASK-FEEDBACK-001 | 3 arquivos coesos (dependência + config + client) | ✅ Coeso — setup indivisível |
| TASK-FEEDBACK-002 | 1 arquivo modificado (`handler.ts`) | ✅ Atômica |

### Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagrama mostra | Status |
|------|------------------------|-----------------|--------|
| TASK-FEEDBACK-001 | Nenhuma | Início Phase 1 | ✅ |
| TASK-FEEDBACK-002 | TASK-FEEDBACK-001 | FEEDBACK-001 → FEEDBACK-002 | ✅ |

### Test Co-location Validation

| Task | Camada criada/modificada | Tipo necessário | Task declara | Status |
|------|--------------------------|-----------------|--------------|--------|
| TASK-FEEDBACK-001 | Config + infra client | unit (mock) | unit | ✅ |
| TASK-FEEDBACK-002 | Function handler | unit | unit | ✅ |
