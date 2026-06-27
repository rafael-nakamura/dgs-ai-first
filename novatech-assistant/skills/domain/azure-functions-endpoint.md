# Skill: Azure Functions Endpoint

**Nível:** Domain
**Quando usar:** Ao criar um novo endpoint HTTP com Azure Functions v4
**Depende de:** `foundation/typescript-conventions`, `foundation/error-handling`

---

## Regras prescritivas

- Usar Azure Functions v4 com API programática (`app.http(...)`)
- Validar input com Zod no `validator.ts` — nunca no handler diretamente
- Retornar `HttpResponse` tipado — nunca retornar objeto puro
- Logging estruturado no início e fim de cada request (correlationId)
- Método, rota e authLevel definidos no registro da função

## Template de handler

```typescript
// src/functions/<nome>/handler.ts
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { validateRequest } from './validator';
import { MyService } from '@/services/my-service';
import { logger } from '@/shared/logger';

async function handler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  const log = logger.child({ invocationId: ctx.invocationId });
  log.info({ url: req.url }, 'Request received');

  const body = await validateRequest(req);
  const result = await MyService.process(body);

  log.info({ resultId: result.id }, 'Request completed');
  return { status: 200, jsonBody: result };
}

app.http('myFunction', {
  methods: ['POST'],
  authLevel: 'function',
  route: 'my-route',
  handler,
});
```

## DON'T

```typescript
// Nunca: lógica de negócio no handler
async function handler(req: HttpRequest) {
  const body = await req.json();
  const embedding = await openai.embeddings.create(...); // vai para services/
}

// Nunca: retornar objeto sem HttpResponseInit
return { data: result }; // use { status: 200, jsonBody: result }
```
