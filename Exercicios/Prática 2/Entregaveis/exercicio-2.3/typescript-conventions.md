# SKILL — TypeScript Conventions (Foundation)

**Nível:** Foundation
**Localização:** `skills/foundation/typescript-conventions.md`
**Depende de:** nenhuma (é a base)
**Usada por:** todas as skills Domain e Artifact deste projeto

---

## Quando carregar esta skill

Carregar esta skill sempre que gerar ou modificar qualquer arquivo `.ts` ou `.tsx` no projeto `db1/novatech-assistant`. É o pré-requisito de toda geração de código TypeScript — as skills `azure-functions-endpoint`, `create-rag-endpoint` e demais assumem que estas convenções estão em vigor.

**Frases que ativam esta skill:**
- "gere código TypeScript seguindo os padrões do projeto"
- "crie um novo arquivo .ts"
- "implemente [qualquer funcionalidade] em TypeScript"
- "adicione [método/função/classe] ao módulo"

---

## Regras prescritivas

### DEVE (obrigatório em todo arquivo TypeScript)

1. **Usar strict mode.** O `tsconfig.json` do projeto tem `"strict": true`. Todo código gerado deve compilar sem erros com strict mode. Nunca suprimir erros com `@ts-ignore` ou `@ts-nocheck`.

2. **Importar de path aliases, não de caminhos relativos.** O alias `@/` aponta para `src/`. Usar `@/shared/logger` e não `../../shared/logger`. Exceção: imports dentro da mesma pasta (ex: `./validator` dentro de `src/functions/query/`) usam caminho relativo.

3. **Tipar explicitamente parâmetros de função e retornos de função pública.** TypeScript infere tipos locais, mas funções exportadas devem ter assinatura explícita para que o contrato seja legível sem IDE.

4. **Usar `import type` para importar apenas tipos.** Reduz o bundle e deixa explícito o que é valor vs tipo.

5. **Usar ES modules.** O projeto usa `"module": "ES2022"`. Nenhum `require()`, `module.exports`, ou `exports.` — apenas `import`/`export`.

6. **Usar `const` por padrão; `let` apenas quando reatribuição é necessária.** Nunca `var`.

7. **Nomear arquivos em kebab-case** (`query-service.ts`, `response-builder.ts`). Nomear classes em PascalCase, funções e variáveis em camelCase, constantes exportadas em UPPER_SNAKE_CASE quando são valores de configuração.

---

### NÃO DEVE (proibido em todo código de produção)

1. **Nunca usar `console.log`, `console.error`, `console.warn`.** O projeto usa `pino` via `@/shared/logger`. Qualquer log deve usar o logger estruturado.

2. **Nunca usar `as any` nem `any` como tipo.** Se o tipo for desconhecido em tempo de compilação, usar `unknown` e fazer narrowing explícito. Se vier de uma API externa sem tipos, criar uma interface ou usar um type assertion verificado.

3. **Nunca hardcodar valores de configuração.** Strings de conexão, endpoints, API keys e feature flags devem vir de `@/shared/config` — que lê de variáveis de ambiente. (Ver skill `env-config`.)

4. **Nunca usar `export *` em barrel files.** Usar exports nomeados explícitos para não expor símbolos internos.

5. **Nunca usar `require()` dinâmico.** Nem em forma de `import()` dinâmico para módulos que podem ser importados estaticamente.

---

## Exemplos — DO / DON'T

### 1. Imports e path aliases

```typescript
// DON'T — caminho relativo que quebra ao mover o arquivo
import { logger } from '../../shared/logger';
import { QueryRequest } from '../../../shared/types';

// DO — path alias do tsconfig.json
import { logger } from '@/shared/logger';
import type { QueryRequest } from '@/shared/types';
```

---

### 2. Tipagem de funções públicas

```typescript
// DON'T — sem assinatura explícita; o chamador não sabe o que recebe
export function buildResponse(data) {
  return { status: 200, jsonBody: data };
}

// DON'T — retorno any; perde type safety downstream
export function buildResponse(data: unknown): any {
  return { status: 200, jsonBody: data };
}

// DO — contrato explícito; compilador verifica o chamador
import type { HttpResponseInit } from '@azure/functions';
import type { QueryResponse } from '@/shared/types';

export function buildResponse(data: QueryResponse): HttpResponseInit {
  return { status: 200, jsonBody: data };
}
```

---

### 3. Tratamento de `unknown` em vez de `any`

```typescript
// DON'T — perde type safety; Copilot gera isso ao fazer parse de body de request
const body = JSON.parse(rawBody) as any;
const question = body.question; // sem verificação — explode em runtime se campo ausente

// DO — usar Zod para parsing e validação em um único passo
import { z } from 'zod';

const QuerySchema = z.object({
  question: z.string().min(1).max(1000),
  sessionId: z.string().uuid().optional(),
});

export type QueryRequest = z.infer<typeof QuerySchema>;

export function parseBody(raw: unknown): QueryRequest {
  return QuerySchema.parse(raw); // lança ZodError com mensagem clara se inválido
}
```

---

### 4. Logging com pino

```typescript
// DON'T — console.log não é estruturado; quebra queries no Application Insights
console.log('Handler called, invocationId:', ctx.invocationId);
console.error('Error:', err);

// DO — logger estruturado com campos indexáveis
import { logger } from '@/shared/logger';

const log = logger.child({ invocationId: ctx.invocationId });
log.info({ url: req.url }, 'Query request received');
log.error({ err }, 'Query request failed');
```

---

### 5. Barrel exports

```typescript
// DON'T — re-exporta tudo, incluindo símbolos internos não públicos
export * from './handler';
export * from './validator';

// DO — exports nomeados explícitos; apenas a API pública do módulo
export { handler } from './handler';
export type { QueryRequest } from './validator';
```

---

### 6. Constantes de configuração

```typescript
// DON'T — hardcode de endpoint; quebra entre ambientes; vaza para logs
const searchEndpoint = 'https://novatech.search.windows.net';
const apiKey = 'abc123secretkey';

// DO — lido de variáveis de ambiente via config centralizado
import { config } from '@/shared/config';

// config.ts lê de process.env e valida na inicialização — ver skill env-config
const { searchEndpoint, searchApiKey } = config.azureSearch;
```

---

## Anti-padrões comuns de LLMs neste contexto

Os padrões abaixo são gerados com frequência pelo Copilot e devem ser identificados no code review:

| Anti-padrão | Por que acontece | Impacto |
|-------------|-----------------|---------|
| `console.log` no lugar de pino | Copilot não sabe do logger do projeto sem contexto | Logs não estruturados no Application Insights; dados de request podem vazar |
| `as any` em chamadas Azure SDK | Azure SDK tem tipos complexos; Copilot faz type assertion para evitar erro de compilação | Perda de type safety; erros em runtime que o compilador poderia ter pego |
| `import` relativo em vez de path alias | Copilot gera o caminho mais óbvio; não lê `tsconfig.json` automaticamente | Imports quebram ao reorganizar pastas; dificulta refatoração |
| `authLevel: 'anonymous'` em Azure Functions | Default usado em tutoriais e exemplos públicos | Endpoint sem autenticação em produção |
| `require()` no lugar de `import` | Copilot mistura padrões CommonJS e ES Modules | Erro de runtime em ambiente que usa ES2022 |
| `export default` no lugar de named exports | Conveniência; mais comum em tutoriais React | Dificulta tree-shaking e renaming automático em IDEs |
| `catch (err: any)` | Copilot não sabe que `err` em TypeScript ≥ 4.0 é `unknown` por padrão com useUnknownInCatchVariables | Perde type safety no tratamento de erros |

---

## Dependências desta skill

Nenhuma — esta é a skill base. Todas as skills Domain e Artifact a referenciam.

## Skills que dependem desta

- `skills/foundation/error-handling.md`
- `skills/foundation/env-config.md`
- `skills/domain/azure-functions-endpoint.md`
- `skills/domain/testing-patterns.md`
- `skills/artifact/create-rag-endpoint.md`
- `skills/artifact/create-integration-test.md`
