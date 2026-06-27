# Skill: Azure AI Search Integration

**Nível:** Domain
**Quando usar:** Ao implementar busca vetorial ou híbrida no Azure AI Search
**Depende de:** `foundation/error-handling`

---

## Regras prescritivas

- Usar `@azure/search-documents` SDK — nunca chamadas HTTP manuais
- Busca vetorial: campo `contentVector`, top-5 resultados por padrão
- Sempre incluir filtro de metadado `vigente: true` nas queries
- Retornar apenas campos necessários (`select` explícito)
- Tratar `NotFound` (índice vazio) como `[]`, não como erro

## DO

```typescript
import { SearchClient } from '@azure/search-documents';
import type { SearchDocument } from '@/shared/types';

async function searchChunks(query: string, embedding: number[]): Promise<SearchDocument[]> {
  const results = await client.search(query, {
    vectorSearchOptions: {
      queries: [{ kind: 'vector', vector: embedding, fields: ['contentVector'], kNearestNeighborsCount: 5 }],
    },
    filter: "vigente eq true",
    select: ['id', 'content', 'sourceDocument', 'section', 'vigente'],
    top: 5,
  });

  const docs: SearchDocument[] = [];
  for await (const result of results.results) {
    docs.push(result.document);
  }
  return docs;
}
```

## DON'T

```typescript
// Nunca: busca sem filtro de vigência
client.search(query, { top: 5 }); // retorna documentos obsoletos

// Nunca: retornar todos os campos
select: ['*'] // exponha apenas o necessário
```
