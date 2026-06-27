# Skill: TypeScript Conventions

**Nível:** Foundation
**Quando usar:** Antes de gerar qualquer código TypeScript neste projeto

---

## Regras prescritivas

- `strict: true` sempre — sem `any` implícito, sem asserções `!` desnecessárias
- Imports absolutos via path aliases: `@/services/search`, `@/shared/types` (nunca `../../../`)
- Arquivos em kebab-case: `response-builder.ts`, `prompt-builder.ts`
- Tipos e interfaces em PascalCase: `QueryRequest`, `SearchResult`
- Funções puras preferidas; máximo 40 linhas por função
- Exportar tipos junto com o módulo que os define (não arquivos `types.ts` separados por módulo)

## DO

```typescript
// Importar com alias
import { SearchService } from '@/services/search';
import type { QueryRequest } from '@/shared/types';

// Tipar retornos explicitamente
async function buildPrompt(query: string, chunks: Chunk[]): Promise<string> {
  // ...
}

// Custom errors tipados
throw new ValidationError('Campo obrigatório ausente: question');
```

## DON'T

```typescript
// Nunca: any implícito
function processResult(result: any) { ... }

// Nunca: imports relativos profundos
import { SearchService } from '../../../services/search';

// Nunca: console.log
console.log('resultado:', result); // use logger.info()
```

## Anti-padrões comuns de LLM

- Gerar `as any` para resolver erros de tipo — corrija o tipo
- Usar `console.log` em vez de `pino`
- Criar interfaces duplicadas em vez de importar de `@/shared/types`
