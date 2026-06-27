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

- [ ] `@azure/cosmos` adicionado em `dependencies` no `package.json` (versão `^4.0.0`)
- [ ] `src/shared/config.ts` inclui validação Zod para: `COSMOS_ENDPOINT` (url), `COSMOS_KEY` (string), `COSMOS_DATABASE_NAME` (string), `COSMOS_FEEDBACK_CONTAINER` (string)
- [ ] `src/shared/cosmos-client.ts` exporta `cosmosClient` (instância de `CosmosClient`) e `getFeedbackContainer(): Container` (lazy singleton que retorna o container configurado)
- [ ] `npm run build` conclui sem erros de tipo TypeScript
- [ ] Testes de unidade verificam que `getFeedbackContainer` usa as env vars corretas (mock do CosmosClient)

**Gate:** `npm run build`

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

- [ ] Handler chama `getFeedbackContainer().items.create(doc)` onde `doc` contém: `id` (UUID via `crypto.randomUUID()`), `queryId`, `isCorrect`, `comment` (opcional), `createdAt` (ISO 8601)
- [ ] Retorna status 201 com `{ id, recorded: true }` em sucesso
- [ ] Em falha de conexão Cosmos DB: loga o erro e retorna 502 com `{ error: "Erro ao registrar feedback" }`
- [ ] Em `ValidationError`: retorna 400 (comportamento já existente preservado)
- [ ] Testes unitários com mock do `getFeedbackContainer`: sucesso de persistência, falha de conexão → 502, body inválido → 400
- [ ] `npm run test:coverage` passa com ≥ 80% linhas/funções no handler de feedback

**Gate:** `npm run test:coverage`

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
