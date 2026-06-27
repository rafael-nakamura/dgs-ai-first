# Code Review — `src/shared/retry.ts`

**Revisor:** Tech Lead  
**Data:** 2026-06-26  
**Arquivo:** `novatech-assistant/src/shared/retry.ts`  
**Contexto:** Código gerado por Copilot, pré-merge review

---

## Resumo Executivo

O código tem uma estrutura sólida e a ideia geral está correta: exponential backoff com jitter, separação de responsabilidades em funções privadas, e distinção entre erros retriable e não-retriable. Contudo, há **4 problemas** que precisam ser corrigidos antes do merge — dois deles podem causar bugs em produção.

---

## Problemas Identificados

### 🔴 #1 — Jitter eliminado silenciosamente no cap de delay (bug em produção)

**Arquivo:** `retry.ts`, linha 38–39  
**Severidade:** Alta

```typescript
// Código atual
const calculateDelay = (attempt: number, baseDelayMs: number, maxDelayMs: number): number => {
  const jitter = Math.floor(Math.random() * (MAX_JITTER_MS + 1));
  const exponentialDelay = baseDelayMs * 2 ** (attempt - 1);
  return Math.min(exponentialDelay + jitter, maxDelayMs); // ← bug aqui
};
```

**Problema:**  
Quando `exponentialDelay + jitter >= maxDelayMs`, o `Math.min` retorna exatamente `maxDelayMs`. Isso significa que **todos os callers que atingem o teto de delay esperam exatamente 2000ms simultaneamente** — o jitter não tem efeito algum. Esse é o problema clássico de *thundering herd*: em situações de alta carga (exatamente quando o retry mais importa), centenas de clientes vão bater no upstream ao mesmo tempo após `maxDelayMs`.

**Ajuste proposto:**  
Aplicar o cap *antes* de somar o jitter, garantindo que o jitter sempre adiciona variação:

```typescript
const calculateDelay = (attempt: number, baseDelayMs: number, maxDelayMs: number): number => {
  const exponentialDelay = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
  const jitter = Math.floor(Math.random() * (MAX_JITTER_MS + 1));
  return exponentialDelay + jitter;
};
```

---

### 🔴 #2 — `UpstreamError` sempre retriable, independente do código HTTP real

**Arquivo:** `retry.ts`, linhas 24–26 / `errors.ts`, linhas 17–23  
**Severidade:** Alta

```typescript
// retry.ts — isRetriableError
if (error instanceof UpstreamError) {
  return true; // ← sempre retria qualquer UpstreamError
}

// errors.ts — classe UpstreamError
export class UpstreamError extends Error {
  readonly statusCode = 502; // ← hardcoded, não aceita o status real do upstream
  // ...
}
```

**Problema:**  
`UpstreamError` tem `statusCode` fixo em `502`, mas pode ser instanciada para representar qualquer falha upstream (404, 400, 401, 403, etc.). A lógica de `isRetriableError` retorna `true` para **qualquer** `UpstreamError`, sem considerar o código HTTP real que originou o erro.

Na prática, se o Azure AI Search retornar um `404` (índice não encontrado) ou `401` (credencial inválida) e o código de chamada envolver em `UpstreamError`, o `withRetry` vai tentar 3 vezes um erro que jamais vai se resolver. Isso desperdiça latência e quotas de API.

**Ajuste proposto:**  
Adicionar `upstreamStatusCode` opcional à `UpstreamError` e usar esse valor na decisão de retry:

```typescript
// errors.ts
export class UpstreamError extends Error {
  readonly statusCode = 502;
  constructor(
    message: string,
    readonly upstreamStatusCode?: number,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = 'UpstreamError';
  }
}

// retry.ts — isRetriableError
if (error instanceof UpstreamError) {
  const upstream = error.upstreamStatusCode;
  // Retria apenas 5xx e 429; erros 4xx são permanentes
  return upstream === undefined || upstream >= 500 || upstream === 429;
}
```

---

### 🟡 #3 — Código morto na linha 66 mascara o erro original

**Arquivo:** `retry.ts`, linha 66  
**Severidade:** Média

```typescript
  // ...fim do for loop
  }

  throw new UpstreamError('Retry attempts exhausted'); // ← nunca alcançado para maxAttempts >= 1
};
```

**Problema:**  
Para qualquer `maxAttempts >= 1`, essa linha é código morto. O loop `for` sempre termina via `return await fn()` ou via `throw error` dentro do catch (na última tentativa, `shouldRetry` é `false` e o erro original é re-lançado). A linha 66 só seria alcançada se `maxAttempts <= 0`, que não é validado.

Além do problema de legibilidade, se o código vier a ser alcançado por bug de refatoração futura, ele **substitui o erro original por uma mensagem genérica**, perdendo o stack trace real — dificultando debug.

**Ajuste proposto:**  
Adicionar validação de entrada e remover o código morto:

```typescript
export const withRetry = async <T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> => {
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  
  if (maxAttempts < 1) {
    throw new Error(`maxAttempts must be >= 1, got ${maxAttempts}`);
  }
  
  // ... resto da lógica
  // Remover o throw ao final — TypeScript ficará satisfeito pois
  // o loop sempre retorna ou lança na última iteração.
};
```

---

### 🟡 #4 — Log do objeto `error` completo pode vazar dados sensíveis

**Arquivo:** `retry.ts`, linha 61  
**Severidade:** Média

```typescript
logger.warn({ attempt, maxAttempts, delayMs, error }, 'Transient error, retrying upstream call');
```

**Problema:**  
Serializar o objeto `error` inteiro pode incluir propriedades adicionadas por SDKs (Azure, Anthropic) que contêm URLs com SAS tokens, headers de requisição (com API keys), ou corpos de resposta com dados de clientes. Em ambientes com log centralizado (Application Insights, Splunk), isso vira um vetor de exposição de credenciais.

**Ajuste proposto:**  
Extrair somente os campos seguros para o log:

```typescript
logger.warn(
  {
    attempt,
    maxAttempts,
    delayMs,
    error: {
      name: (error as Error)?.name,
      message: (error as Error)?.message,
      statusCode: (error as { statusCode?: number })?.statusCode,
    },
  },
  'Transient error, retrying upstream call'
);
```

---

## Resumo dos Ajustes

| # | Problema | Severidade | Impacto em Prod? |
|---|----------|-----------|-----------------|
| 1 | Jitter eliminado no teto de delay — thundering herd | 🔴 Alta | Sim — degradação em alta carga |
| 2 | `UpstreamError` sempre retriable — retries desnecessários em 4xx | 🔴 Alta | Sim — latência e quota desperdiçados |
| 3 | Código morto que mascara erro original | 🟡 Média | Latente — risco em refatorações |
| 4 | Objeto `error` completo no log — vazamento de dados sensíveis | 🟡 Média | Sim — risco de compliance |

---

## O que está bem

- Separação clara de responsabilidades (`isRetriableError`, `calculateDelay`, `sleep`, `withRetry`)
- `ValidationError` e `ContextBudgetError` corretamente excluídos do retry
- Interface `RetryOptions` com valores padrão sensatos
- Uso de `??` (nullish coalescing) corretamente para defaults

---

## Conclusão

**Bloqueante para merge:** Issues #1 e #2 devem ser corrigidos. O código pode causar comportamentos incorretos em produção (retries desnecessários em erros permanentes e thundering herd sob carga).

Issues #3 e #4 são recomendações de qualidade/segurança que devem ir no mesmo PR para não acumular dívida técnica.
