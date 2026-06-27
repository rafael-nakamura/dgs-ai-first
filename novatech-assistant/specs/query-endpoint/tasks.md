# Tasks — Query Endpoint

**Status:** Em Revisão (aguardando aprovação TL — Gate 2)
**Autor:** Dev Pleno — gerado com Claude (chat), 2026-06-26
**Revisado por:** —
**Referência:** `specs/query-endpoint/plan.md`

---

## Contexto de implementação

O protótipo de RAG do Cenário 1 (Dev 1.3) validou a abordagem end-to-end usando ChromaDB +
sentence-transformers open-source. Aprendizados incorporados nesta implementação de produção:

- **Chunking de tabelas**: o protótipo identificou que tabelas quebram o contexto quando divididas
  sem overlap. O chunker de produção usará overlap de 10% (a ser tratado no pipeline de ingestão).
- **Context budget validado**: protótipo confirmou que ~8K de chunks + ~4K de system prompt cabe
  na janela do GPT-4o com folga para pergunta + histórico (ADR-0002).
- **Vigência como metadado**: tentativa de filtrar por data de modificação no protótipo produziu
  falsos positivos. Decisão: campo `vigente` como booleano indexado (ADR-0003).

Esta implementação troca ChromaDB por Azure AI Search e sentence-transformers por
Azure OpenAI embeddings — mesma arquitetura, SDK de produção.

---

## Diagrama de dependências

```
Phase 1 — sem dependências (paralelo OK)
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│  TASK-Q-001  │  │  TASK-Q-003  │  │  TASK-Q-004  │
│  validator   │  │  embedding   │  │   search     │
└──────┬───────┘  └──────┬───────┘  └──────┬───────┘
       │                 │                 │
Phase 2 — depende de Q-001         ┌──────────────┐
       │                 │         │  TASK-Q-005  │
       ↓                 │         │   prompt     │
┌──────────────┐         │         └──────┬───────┘
│  TASK-Q-002  │         │                │
│   handler    │         └────────────────┘
│  (estrutura) │                 │
└──────┬───────┘                 ↓
       │                 Phase 3 — depende de Q-003..Q-005
       │          ┌──────────────────────────────────────┐
       │          │             TASK-Q-006               │
       │          │         QueryService (RAG)           │
       │          └──────────────────┬───────────────────┘
       │                             │
       └─────────────────────────────┘
                         ↓
                Phase 4 — conectar tudo
                ┌──────────────────┐
                │   TASK-Q-007    │
                │ handler → Query  │
                └────────┬─────────┘
                         ↓
                Phase 5 — testes de integração
                ┌──────────────────┐
                │   TASK-Q-008    │
                │  integration     │
                └──────────────────┘
```

---

## Tasks

---

### TASK-Q-001 — Schema de validação Zod e tipos TypeScript [P]

**Onde:** `src/functions/query/validator.ts`

**Descrição:** Criar o schema Zod para o POST body do query endpoint e a função `validateRequest`
que recebe o `HttpRequest` do Azure Functions v4 e lança `ValidationError` com mensagem específica
em caso de input inválido.

**Critérios de aceite:**

- [ ] POST com body que não é JSON válido lança `ValidationError('Request body must be valid JSON')`
- [ ] POST com body sem campo `question` lança `ValidationError` com mensagem indicando campo obrigatório
- [ ] POST com `question: ""` (string vazia) lança `ValidationError`
- [ ] POST com `question` acima de 1.000 caracteres lança `ValidationError`
- [ ] `conversationHistory` é opcional; quando presente, aceita no máximo 6 itens
  (3 turnos user/assistant — alinhado com ADR-0002: histórico limitado a 3 rounds)
- [ ] Tipo `QueryRequest` derivado via `z.infer<typeof queryRequestSchema>` — nenhuma interface
  TypeScript manual duplica os campos do schema
- [ ] Teste unitário em `tests/unit/query/validator.test.ts` cobre os 4 casos inválidos acima
  + 1 happy path com `conversationHistory` de 3 turnos

**Dependências:** Nenhuma
**Estimativa:** P (< 2h)

---

### TASK-Q-002 — Azure Function HTTP trigger: estrutura do handler [P]

**Onde:** `src/functions/query/handler.ts`

**Descrição:** Registrar a Azure Function com `app.http()` (API v4), integrar o validador,
estruturar logging com pino e mapear errors para status HTTP corretos. O pipeline RAG permanece
como TODO até TASK-Q-007 — handler entregue nesta task é o skeleton funcional.

**Critérios de aceite:**

- [ ] Função registrada: `app.http('query', { methods: ['POST'], authLevel: 'function', route: 'query' })`
- [ ] Logger criado como `logger.child({ invocationId: ctx.invocationId })` — não `logger` global
- [ ] Log de entrada: `{ url }` no início de cada request
- [ ] Log de saída: `{ durationMs, status }` no fim de cada request (inclusive erros)
- [ ] Mapeamento de erros: `ValidationError` → 400, `ContextBudgetError` → 422,
  `UpstreamError` → 502, outros → 500
- [ ] Respostas de erro incluem `{ error: string }` no body — nunca stack trace exposto
- [ ] Nenhum `console.log` ou `console.error` — somente o logger pino
- [ ] Teste de integração (MSW): POST sem `question` retorna 400 com `{ error: "..." }`;
  POST com body válido retorna 501 (Not Implemented) enquanto pipeline não está conectado

**Dependências:** TASK-Q-001
**Estimativa:** P (< 2h)

---

### TASK-Q-003 — Serviço de embedding via Azure OpenAI [M]

**Onde:** `src/services/completion.ts` — adicionar função `generateEmbedding`

**Descrição:** Função que recebe uma string e retorna o vetor de embedding via Azure OpenAI
(modelo `text-embedding-ada-002`). Chamadas envolvidas em `withRetry` de `src/shared/retry.ts`.

**Critérios de aceite:**

- [ ] `generateEmbedding(text: string): Promise<number[]>` exportada de `completion.ts`
- [ ] Retorna array de exatamente 1.536 números (dimensão padrão do ada-002)
- [ ] Lança `UpstreamError` com `upstreamStatusCode` quando Azure OpenAI retorna erro HTTP
- [ ] `withRetry` gerencia retries em 429/5xx — `generateEmbedding` não implementa retry próprio
- [ ] Teste unitário com MSW mock: sucesso retorna embedding, 429 é retriável, 401 lança
  `UpstreamError(msg, 401)` imediatamente

**Dependências:** Nenhuma (`withRetry` já implementado em `src/shared/retry.ts`)
**Estimativa:** M (2–4h)

---

### TASK-Q-004 — Busca de chunks no Azure AI Search [M]

**Onde:** `src/services/search.ts`

**Descrição:** Função que recebe o vetor de embedding e retorna os top-5 chunks do índice Azure
AI Search, filtrando por `vigente eq true` (ADR-0003: documentos desatualizados nunca servidos).

**Critérios de aceite:**

- [ ] `searchChunks(embedding: number[], maxChunks?: number): Promise<SearchDocument[]>` exportada
- [ ] Default: retorna top-5 chunks; `maxChunks` sobrescreve (mínimo 1, máximo 10)
- [ ] Filter OData: `$filter=vigente eq true` incluído em toda query — nunca omitido
- [ ] Retorna `[]` quando não há matches (não lança erro)
- [ ] Cada `SearchDocument` inclui: `id`, `content`, `sourceDocument`, `section`, `vigente`
- [ ] Lança `UpstreamError` com `upstreamStatusCode` quando AI Search retorna 5xx ou 429
- [ ] Teste unitário com MSW mock: retorna 2 docs, retorna vazio, 503 lança `UpstreamError(msg, 503)`

**Dependências:** Nenhuma
**Estimativa:** M (2–4h)

---

### TASK-Q-005 — Prompt builder com context budget [M]

**Onde:** `src/services/prompt-builder.ts`

**Descrição:** Função que monta o prompt final com system prompt + chunks + pergunta + histórico,
respeitando o context budget de ~12.500 tokens (ADR-0002: ~4K system + ~8K chunks + pergunta +
histórico ≤ 3 turnos mais recentes).

**Critérios de aceite:**

- [ ] `buildPrompt(question, chunks, history?): string` exportada
- [ ] System prompt carregado de `prompts/system-prompt.md` (path relativo ao root do projeto)
- [ ] Lança `ContextBudgetError` quando tokens estimados excedem 12.500
  (estimativa: 1 token ≈ 4 chars para textos em português)
- [ ] `conversationHistory` truncado para os 3 turnos mais recentes quando `history.length > 3`
- [ ] Chunks com `vigente: false` nunca incluídos — validação defensiva além do filtro de busca
- [ ] Chunks ordenados por score de relevância (maior score primeiro)
- [ ] Teste unitário: happy path, budget ultrapassado lança `ContextBudgetError`,
  histórico de 5 turnos truncado para 3

**Dependências:** Nenhuma
**Estimativa:** M (2–4h)

---

### TASK-Q-006 — QueryService: orquestrador do pipeline RAG [M]

**Onde:** `src/services/query-service.ts` (arquivo novo)

**Descrição:** Serviço que conecta embedding → busca → prompt → completion em pipeline
sequencial. Cada chamada de rede envolvida em `withRetry`.

**Critérios de aceite:**

- [ ] `QueryService.query(request: QueryRequest): Promise<QueryResponse>` exportado como classe
  com método estático
- [ ] Pipeline na ordem: `withRetry(generateEmbedding)` → `withRetry(searchChunks)` →
  `buildPrompt` → `withRetry(generateCompletion)` → retornar `QueryResponse`
- [ ] `QueryResponse` inclui obrigatoriamente: `answer` (string não vazia) e
  `sourceDocuments` (array com ao menos 1 item com `sourceDocument` e `section`)
- [ ] Quando `searchChunks` retorna `[]`, QueryService lança `NotFoundError`
  — completion nunca chamado desnecessariamente
- [ ] `ContextBudgetError` de `buildPrompt` propagado sem wrapping
- [ ] `UpstreamError` após todas as tentativas de retry propagado sem wrapping
- [ ] Teste unitário com MSW: pipeline completo com sucesso, embedding falha após 3 retries,
  chunks vazios lançam `NotFoundError`

**Dependências:** TASK-Q-003, TASK-Q-004, TASK-Q-005
**Estimativa:** M (2–4h)

---

### TASK-Q-007 — Conectar handler ao QueryService [P]

**Onde:** `src/functions/query/handler.ts` (modificar)

**Descrição:** Remover o stub "Not implemented" e conectar ao `QueryService.query()`.
Adicionar log de duração da chamada e mapear `NotFoundError` para 404.

**Critérios de aceite:**

- [ ] `QueryService.query(body)` chamado após `validateRequest(req)`
- [ ] `startTime` capturado antes da chamada; `durationMs` logado após
- [ ] `NotFoundError` mapeado para 404 em `buildErrorResponse` e `response-builder.ts`
- [ ] Resposta de sucesso construída via `buildResponse(result)`
- [ ] Teste de integração (MSW): POST válido → 200 com `QueryResponse` completo;
  POST com pergunta sem chunks → 404 com `{ error: "Nenhuma informação encontrada" }`

**Dependências:** TASK-Q-002, TASK-Q-006
**Estimativa:** P (< 2h)

---

### TASK-Q-008 — Testes de integração end-to-end [G]

**Onde:** `tests/integration/query/`

**Descrição:** Suíte completa de testes de integração que exercita o handler com MSW mockando
Azure OpenAI e Azure AI Search. Usa fixtures realistas do domínio de logística (Anexo B).

**Critérios de aceite:**

- [ ] Happy path: POST `{ question: "Qual o SLA Gold?" }` → 200 com `{ answer, sourceDocuments }`
- [ ] Validação: POST `{}` → 400; POST `{ question: "" }` → 400
- [ ] Not found: POST `{ question: "Qual o prazo de entrega para Marte?" }` → 404
- [ ] Erro upstream: MSW simula 503 do AI Search → handler retorna 502
- [ ] Context budget: pergunta com histórico muito longo → 422
- [ ] Guardrail de domínio: POST `{ question: "Posso devolver carga perigosa?" }` → 200
  com resposta que inclui negativa explícita (fixture do Anexo B — chunk PROC-042 v2)
- [ ] Cobertura ≥ 80% de linhas em `handler.ts`, `query-service.ts`, `validator.ts`
- [ ] Nenhum teste faz chamadas reais para Azure — MSW intercepta tudo

**Dependências:** TASK-Q-007
**Estimativa:** G (4–8h)

---

## Tabela de verificação

| Task | Arquivo | Atômica? | Critérios verificáveis? | Gate |
|------|---------|----------|------------------------|------|
| TASK-Q-001 | `src/functions/query/validator.ts` | ✅ 1 arquivo | ✅ 4 casos + happy path | `npm test` |
| TASK-Q-002 | `src/functions/query/handler.ts` | ✅ 1 arquivo | ✅ 400/422/502/500 + pino | `npm test` |
| TASK-Q-003 | `src/services/completion.ts` (adicionar) | ✅ 1 função | ✅ vetor 1536 + retry | `npm test` |
| TASK-Q-004 | `src/services/search.ts` | ✅ 1 arquivo | ✅ filtro vigente + empty | `npm test` |
| TASK-Q-005 | `src/services/prompt-builder.ts` | ✅ 1 arquivo | ✅ budget + truncate | `npm test` |
| TASK-Q-006 | `src/services/query-service.ts` | ✅ 1 arquivo novo | ✅ pipeline + errors | `npm test:coverage` |
| TASK-Q-007 | `src/functions/query/handler.ts` (editar) | ✅ 1 conexão | ✅ 200 + 404 | `npm test:coverage` |
| TASK-Q-008 | `tests/integration/query/` | ✅ 1 suíte | ✅ 7 cenários + ≥80% | `npm run test:coverage` |
