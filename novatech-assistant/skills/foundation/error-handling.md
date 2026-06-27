# Skill: Error Handling

**Nível:** Foundation
**Quando usar:** Antes de gerar código que faz chamadas externas ou pode lançar erros

---

## Regras prescritivas

- Usar custom errors de `@/shared/errors.ts` — nunca `new Error('...')` genérico
- Toda chamada a Azure AI Search ou Azure OpenAI deve ter retry com exponential backoff
- Logar com `pino` (importado de `@/shared/logger`) antes de propagar erros
- HTTP 4xx → erro do cliente (não retry); HTTP 5xx → erro do servidor (retry)

## Custom Errors disponíveis

```typescript
// @/shared/errors.ts
ValidationError    // input inválido (400)
NotFoundError      // recurso não encontrado (404)
UpstreamError      // falha em serviço externo (502)
ContextBudgetError // prompt excedeu context budget
```

## DO

```typescript
import { logger } from '@/shared/logger';
import { UpstreamError } from '@/shared/errors';

async function callOpenAI(prompt: string): Promise<string> {
  try {
    return await withRetry(() => openaiClient.complete(prompt));
  } catch (err) {
    logger.error({ err }, 'OpenAI completion failed');
    throw new UpstreamError('OpenAI unavailable', { cause: err });
  }
}
```

## DON'T

```typescript
// Nunca: swallow error silenciosamente
try {
  await callOpenAI(prompt);
} catch (_) {}

// Nunca: error genérico sem contexto
throw new Error('falhou');

// Nunca: console.error
console.error('erro:', err);
```
