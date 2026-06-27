# Skill: Create Integration Test

**Nível:** Artifact
**Quando usar:** Ao criar testes de integração para endpoints Azure Functions
**Depende de:** `domain/testing-patterns`, `foundation/error-handling`

---

> A ser detalhado pelo QA (Exercício 2.3).

## Estrutura esperada

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { sampleChunks, sampleQuery } from '@tests/fixtures/chunks';

const server = setupServer(
  http.post('*/openai/deployments/*', () =>
    HttpResponse.json({ choices: [{ message: { content: 'Resposta mockada' } }] })
  )
);

describe('QueryEndpoint', () => {
  beforeAll(() => server.listen());
  afterAll(() => server.close());

  it('should return answer with source_document when query matches indexed content', async () => {
    // arrange
    const request = { question: sampleQuery.question };

    // act
    const response = await handler(buildRequest(request));

    // assert
    expect(response.status).toBe(200);
    expect(response.jsonBody.source_document).toBeTruthy();
    expect(response.jsonBody.answer).not.toContain('não sei');
  });
});
```
