# Exercício 2.2 — Implementação de Spec com Spec Driven Development

**Papel:** Desenvolvedor Pleno
**Data:** 2026-06-26
**Ferramentas:** Claude (chat) para tasks.md + GitHub Copilot para implementação
**Entregáveis:** tasks.md · código (validator.ts + handler.ts) · revisão crítica

---

## Conexão com o Cenário 1

Na fase anterior (Dev 1.3), construímos um protótipo de RAG com ferramentas open-source:
ChromaDB + sentence-transformers + LangChain. O protótipo validou a abordagem e revelou dois
problemas que moldaram as decisões de produção:

1. **Chunking de tabelas** quebrava o contexto — overlap maior seria necessário.
2. **Filtro por vigência** via data de modificação gerava falsos positivos — o campo `vigente`
   como booleano indexado (ADR-0003) resolve de forma determinística.

A arquitetura de produção mantém a mesma estrutura do protótipo: embedding → busca vetorial →
montagem de prompt → completion. A diferença é o SDK: Azure AI Search substitui ChromaDB,
Azure OpenAI substitui sentence-transformers. O context budget (~4K system + ~8K chunks)
foi calibrado com dados reais no protótipo (ADR-0002).

---

## Etapa 1 — Conversão do plan.md em tasks.md (Claude chat)

### Prompt utilizado no Claude

> Tenho o seguinte plan.md para o query endpoint de uma Azure Function TypeScript:
>
> [colado o conteúdo do plan.md fornecido no exercício]
>
> Preciso converter isso em tasks atômicas. Cada task deve ter: ID, descrição de uma linha,
> critérios de aceite verificáveis (com casos de teste específicos), dependências entre tasks,
> e tamanho (P < 2h / M 2–4h / G 4–8h).
>
> Regras:
> - Cada task deve tocar no máximo 1–2 arquivos e ser testável isoladamente.
> - Critérios de aceite no estilo "POST sem campo question retorna 400" — não "endpoint funciona".
> - Listar dependências explicitamente para identificar o que pode rodar em paralelo.
> - A primeira task deve ser a validação de input (validator.ts) pois é o pré-requisito de tudo.

### Iteração com o Claude (role-play de Tech Lead)

Após a primeira versão, pedi ao Claude para atuar como Tech Lead e apontar problemas:

**Claude (Tech Lead):**

> "TASK-Q-002 (handler) tem critério vago: 'body inválido retorna erro'. Qual status?
> Qual formato de body da resposta de erro? E qual é o critério de aceite enquanto o
> pipeline RAG não estiver implementado — o teste vai falhar ao tentar chamar algo que
> não existe."

**Ajuste aplicado:** Critério de aceite de TASK-Q-002 especificado com status HTTP por tipo
de erro (`ValidationError` → 400, `ContextBudgetError` → 422, `UpstreamError` → 502) e
adicionado critério de que o stub retorna 501 enquanto o pipeline não está conectado.

**Claude (Tech Lead):**

> "TASK-Q-006 (QueryService) tem dependência de Q-003, Q-004 e Q-005 — mas Q-001 não está
> listada. O QueryService usa `QueryRequest` de `validator.ts`. Adicione a dependência."

**Ajuste aplicado:** Adicionado `TASK-Q-001` como dependência transitiva de TASK-Q-006
via o tipo `QueryRequest`.

### Artefato gerado

**Localização no repositório:** `specs/query-endpoint/tasks.md`

O tasks.md completo está em `novatech-assistant/specs/query-endpoint/tasks.md` com 8 tasks,
diagrama de dependências, e tabela de verificação.

---

## Etapa 2 — Implementação com GitHub Copilot (TASK-Q-001 e TASK-Q-002)

### Contexto do Copilot

Ambiente: VS Code com GitHub Copilot habilitado. `AGENTS.md` e `skills/foundation/typescript-conventions.md`
presentes no repositório como contexto para o Copilot. A primeira task selecionada para implementação
foi TASK-Q-001 (validator.ts) + TASK-Q-002 (handler.ts), pois são o entry point do endpoint.

### Output inicial do Copilot para `handler.ts` (v0)

O Copilot gerou o seguinte código para `src/functions/query/handler.ts`:

```typescript
// Copilot output v0 — antes da revisão crítica
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { validateRequest } from './validator';

async function handler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  console.log('Handler called, invocationId:', ctx.invocationId);  // ← Problema #1

  try {
    const body = await validateRequest(req);
    console.log('Request validated:', JSON.stringify(body));        // ← Problema #1 e #4

    // Stub response
    return {
      status: 200,
      body: JSON.stringify({ answer: 'Not implemented', source_document: '' }),
      // ← Problema #2: sem Content-Type
    };
  } catch (err) {
    console.error('Error:', err);                                    // ← Problema #1
    return {
      status: 500,                                                   // ← Problema #3
      body: JSON.stringify({ error: 'Internal server error' }),
    };
  }
}

app.http('query', {
  methods: ['POST'],
  authLevel: 'anonymous',                                            // ← Problema #5
  route: 'query',
  handler,
});
```

O `validator.ts` gerado pelo Copilot ficou correto na primeira tentativa — schema Zod com
`.safeParse()`, `ValidationError` e `z.infer<>`. Nenhum ajuste necessário.

---

## Etapa 3 — Revisão Crítica do Código Copilot (handler.ts v0)

### Problema #1 — `console.log` e `console.error` em vez de pino (Alta)

**Onde:** Linhas 4, 8 e 12 do handler v0.

**Por que é um problema real:**
O projeto define `pino` como o único logger (AGENTS.md → Coding Standards, ADR implícita no
plan.md). `console.log` em Azure Functions é capturado pelo runtime e aparece nos logs como
texto não estruturado, sem campos como `invocationId`, `service`, ou `level`. Isso quebra
qualquer query de log estruturado (Application Insights, Log Analytics) e impossibilita
correlação entre requests.

**Ajuste aplicado:**
```typescript
// Antes
console.log('Handler called, invocationId:', ctx.invocationId);

// Depois
const log = logger.child({ invocationId: ctx.invocationId });
log.info({ url: req.url }, 'Query request received');
```

---

### Problema #2 — Ausência de `Content-Type` nas respostas (Média)

**Onde:** Objeto de retorno sem `headers` nem uso de `jsonBody`.

**Por que é um problema real:**
O Azure Functions v4 expõe duas formas de retornar JSON: `body: JSON.stringify(...)` (que não
define `Content-Type` automaticamente) e `jsonBody: ...` (que define `Content-Type: application/json`
automaticamente). O Copilot usou a primeira forma. Clientes que checam `Content-Type` antes de
parsear (como o Bot Framework SDK e alguns clientes HTTP) falhariam silenciosamente.

**Ajuste aplicado:**
```typescript
// Antes
return {
  status: 200,
  body: JSON.stringify({ answer: 'Not implemented', source_document: '' }),
};

// Depois — usando jsonBody (Azure Functions v4)
return buildResponse(result); // buildResponse usa { status: 200, jsonBody: data }
```

---

### Problema #3 — `catch` genérico retorna 500 para `ValidationError` (Alta)

**Onde:** Bloco `catch (err)` retornando `status: 500` incondicionalmente.

**Por que é um problema real:**
`validateRequest` lança `ValidationError` (status semântico 400) quando o input é inválido.
O Copilot capturou tudo no mesmo `catch` e retornou 500, transformando um erro do cliente
(4xx) em um erro de servidor (5xx). Isso:
- Polui métricas de erro — alertas de 5xx disparam para inputs inválidos.
- Viola o contrato REST — o cliente não sabe que enviou um body incorreto.
- Interfere com retry logic do cliente — clientes geralmente retêm retries em 5xx mas não em 4xx.

**Ajuste aplicado:**
```typescript
// Antes
} catch (err) {
  return { status: 500, body: JSON.stringify({ error: 'Internal server error' }) };
}

// Depois — via buildErrorResponse que mapeia por tipo
} catch (err) {
  log.error({ err }, 'Query request failed');
  return buildErrorResponse(err);
  // ValidationError → 400, ContextBudgetError → 422, UpstreamError → 502, outros → 500
}
```

---

### Problema #4 — Serialização do body no log (Média — segurança)

**Onde:** `console.log('Request validated:', JSON.stringify(body))`.

**Por que é um problema real:**
O campo `question` pode conter perguntas sobre processos internos da NovaTech (SLAs de clientes,
valores de contrato, dados de devoluções). Logar o body completo em Application Insights ou
qualquer sistema de log centralizado é um risco de exposição de dados — especialmente
considerando que o Confluence tem dados de clientes (mencionado na análise de riscos MCP 2.1).

**Ajuste aplicado:**
```typescript
// Antes
console.log('Request validated:', JSON.stringify(body));

// Depois — apenas metadados sem conteúdo da pergunta
log.info({ questionLength: body.question.length }, 'Request validated');
```

---

### Problema #5 — `authLevel: 'anonymous'` em código de produção (Média)

**Onde:** Configuração do `app.http`.

**Por que é um problema real:**
`authLevel: 'anonymous'` remove toda autenticação da Azure Function — qualquer chamada HTTP
sem credencial seria aceita. Em produção o endpoint deve usar `authLevel: 'function'`
(requer Function Key) ou `authLevel: 'admin'` (requer Master Key). O Copilot escolheu
`'anonymous'` por conveniência durante desenvolvimento, mas isso não deve ir para um PR
de código de produção.

**Ajuste aplicado:**
```typescript
// Antes
app.http('query', { ..., authLevel: 'anonymous', ... });

// Depois
app.http('query', { ..., authLevel: 'function', ... });
```

---

## Etapa 4 — Código revisado (handler.ts v1)

Após aplicar os 5 ajustes, o código ficou:

```typescript
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { validateRequest } from './validator';
import { buildResponse, buildErrorResponse } from './response-builder';
import { logger } from '@/shared/logger';

// TODO: importar QueryService quando implementado (TASK-Q-007)
// import { QueryService } from '@/services/query-service';

async function handler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  const log = logger.child({ invocationId: ctx.invocationId });
  log.info({ url: req.url }, 'Query request received');

  try {
    const body = await validateRequest(req);
    log.info({ questionLength: body.question.length }, 'Request validated');

    // TODO: implementar pipeline RAG (TASK-Q-007)
    // const result = await QueryService.query(body);
    // return buildResponse(result);

    throw new Error('Not implemented');
  } catch (err) {
    log.error({ err }, 'Query request failed');
    return buildErrorResponse(err);
  }
}

app.http('query', {
  methods: ['POST'],
  authLevel: 'function',
  route: 'query',
  handler,
});
```

Este é o código atualmente em `src/functions/query/handler.ts` no repositório.

---

## Resumo dos entregáveis

| Artefato | Localização no repositório | Status |
|----------|---------------------------|--------|
| `tasks.md` | `specs/query-endpoint/tasks.md` | ✅ 8 tasks atômicas com critérios verificáveis |
| `validator.ts` | `src/functions/query/validator.ts` | ✅ Schema Zod + tipos + `validateRequest` |
| `handler.ts` (v1 revisado) | `src/functions/query/handler.ts` | ✅ Pino, mapeamento de erros, sem authLevel anonymous |
| Revisão crítica | Este documento, Etapa 3 | ✅ 5 problemas reais com ajustes propostos |

### Resumo da revisão crítica

| # | Problema | Severidade | Impacto real |
|---|----------|-----------|-------------|
| 1 | `console.log` em vez de pino | 🔴 Alta | Logs não estruturados quebram correlação no Application Insights |
| 2 | Sem `Content-Type` nas respostas | 🟡 Média | Clientes que checam header antes de parsear falhariam |
| 3 | `catch` genérico → 500 para `ValidationError` | 🔴 Alta | 4xx vira 5xx, polui métricas e quebra retry logic do cliente |
| 4 | Body completo serializado no log | 🟡 Média | Risco de exposição de dados de clientes NovaTech no log |
| 5 | `authLevel: 'anonymous'` em código de produção | 🟡 Média | Endpoint sem autenticação se for para produção sem revisão |

**Bloqueantes para PR:** Problemas #1 e #3 — devem ser corrigidos antes do merge.
Problemas #2, #4 e #5 são recomendados no mesmo PR para não acumular dívida técnica.
