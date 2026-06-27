# Skill: Create RAG Endpoint

**Nível:** Artifact
**Quando usar:** Ao criar um endpoint completo de query RAG (receber pergunta → buscar chunks → gerar resposta)
**Depende de:** `domain/azure-functions-endpoint`, `domain/azure-ai-search-integration`, `foundation/error-handling`

---

## Passo a passo

1. Criar `src/functions/<nome>/validator.ts` com schema Zod do request/response
2. Criar `src/functions/<nome>/handler.ts` seguindo o template de Azure Functions
3. Criar ou reusar `src/services/search.ts` para busca vetorial
4. Criar ou reusar `src/services/completion.ts` para chamada ao OpenAI
5. Criar `src/services/prompt-builder.ts` para montar o prompt com chunks
6. Registrar a função no `src/functions/index.ts`

## Context Budget (ADR-0002)

```
system prompt    ~4K tokens
chunks (5 × 1.5K) ~7.5K tokens
pergunta + histórico ~1K tokens
─────────────────────────────
total máx.       ~12.5K tokens
```

> Implementar `ContextBudgetError` se o prompt ultrapassar o limite.

## Template de response

```typescript
interface QueryResponse {
  answer: string;
  source_document: string;   // obrigatório — nunca omitir
  confidence: 'high' | 'medium' | 'low';
  warning: string | null;
}
```
