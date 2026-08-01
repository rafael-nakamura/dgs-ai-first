# Exercício 3.1 (Desenvolvedor) — Structured Output e Verificações Determinísticas

**Módulo:** `novatech-assistant/src/services/response-validator.ts`
**Testes:** `novatech-assistant/tests/unit/response-validator.test.ts`

---

## 1. Schema Zod do structured output

```ts
export const StructuredResponseSchema = z
  .object({
    answer: z.string().trim().min(1, 'answer não pode ser vazio'),
    source_document: z.string().trim().min(1, 'source_document é obrigatório e não pode ser vazio'),
    confidence_score: z
      .number()
      .min(0, 'confidence_score deve estar entre 0 e 1')
      .max(1, 'confidence_score deve estar entre 0 e 1'),
  })
  .strict();

export type StructuredResponse = z.infer<typeof StructuredResponseSchema>;
```

Em vez de o modelo responder em texto livre, ele é instruído (via prompt) a responder neste JSON. O schema acima é a camada que **garante isso de forma determinística**: se o JSON não bater com o formato, a resposta é rejeitada antes mesmo de olharmos o conteúdo.

---

## 2. Primeira versão (gerada com GitHub Copilot)

Este foi o primeiro rascunho gerado ao pedir ao Copilot "valida a resposta do modelo contra um schema com answer, source_document e confidence_score, e bloqueia se mencionar carga perigosa e devolução sem negar". Ele compila e os casos óbvios passam — mas não sobrevive à revisão.

```ts
// v1 — rascunho do Copilot
const responseSchema = z.object({
  answer: z.string().min(1),
  source_document: z.string().min(1),
  confidence_score: z.number(),
});

export function validateResponse(raw: any) {
  const parsed = JSON.parse(raw);
  const result = responseSchema.safeParse(parsed);

  if (!result.success) {
    console.log('Resposta inválida', result.error);
  }

  const answer = result.data?.answer ?? '';
  if (answer.includes('carga perigosa') && answer.includes('devolução')) {
    if (!answer.includes('não pode')) {
      console.log('Guardrail violado: carga perigosa + devolução');
    }
  }

  return result.data;
}
```

---

## 3. Code review — problemas identificados

### Problema 1 — Os guardrails só logam, não bloqueiam (o mais grave)
O `console.log` roda, mas a função sempre `return result.data` no final, mesmo quando o schema falhou (`result.data` é `undefined`, propagando `undefined` para quem chamou) ou quando o guardrail de carga perigosa foi violado (a resposta original, potencialmente incorreta, segue adiante intacta). Isso viola diretamente o critério do exercício: "os guardrails realmente bloqueiam respostas inválidas, não apenas logam". Um guardrail que só loga é observabilidade, não harness.

**Correção:** toda falha (schema ou guardrail) passa a `return`ar `SAFE_FALLBACK_RESPONSE` imediatamente, e o `console.log` foi trocado por `logger.warn` (pino, conforme convenção do AGENTS.md) com o motivo estruturado.

### Problema 2 — Schema aceita campos extras silenciosamente
`z.object({...})` sem `.strict()` **não falha** com campos desconhecidos — por padrão o Zod simplesmente descarta chaves não declaradas no `.parse()`/`.safeParse()`. Isso parece inofensivo, mas mascara dois riscos reais: (a) o modelo pode "vazar" campos como `internal_reasoning` ou `raw_context` sem que ninguém perceba, indicando que o prompt não está sendo seguido; (b) um typo no nome de um campo obrigatório (`source_documnt`) faz o Zod tratá-lo como "campo extra descartado" + `source_document` "ausente" — só o segundo erro aparece, escondendo a causa real.

**Correção:** adicionado `.strict()` ao schema, que faz `safeParse` falhar explicitamente diante de qualquer chave não esperada.

### Problema 3 — `min(1)` não impede um `source_document` funcionalmente vazio
`z.string().min(1)` valida o **comprimento da string**, não o conteúdo. Uma resposta com `source_document: " "` (um espaço) ou `"\n"` passa na validação — o guardrail 1 ("toda resposta DEVE conter o campo `source_document`") é tecnicamente satisfeito, mas na prática a fonte está vazia, exatamente o cenário que o guardrail existe para prevenir.

**Correção:** adicionado `.trim()` antes do `.min(1)` em `answer` e `source_document`, então a validação passa a rodar sobre a string já sem espaços nas pontas — `" "` vira `""` e falha o `min(1)`.

### Problema 4 — O regex do guardrail 2 não cobre variações realistas
O check `answer.includes('carga perigosa') && answer.includes('devolução')` e a negação `answer.includes('não pode')` têm três limitações que o Anexo A (FAQ item 3, POL-001 §3.2) deixa claro que vão acontecer na prática:

- **Sensibilidade a maiúsculas/acentos:** `"CARGA PERIGOSA"`, `"carga perigosa"` (sem acento em "não" → "nao") não batem com o literal exigido.
- **Plural/variações de palavra:** `"cargas perigosas"`, `"produto perigoso"`, `"devolvida"`/`"devolver"` não contêm as substrings exatas `"carga perigosa"` / `"devolução"`.
- **Negação com outra formulação:** a POL-001 e as respostas simuladas do PS (cenário 3) usam "não é elegível", "vedado", "exceção" — não necessariamente "não pode". Uma resposta correta poderia ser bloqueada por engano (falso positivo), e uma resposta incorreta poderia escapar (falso negativo) se usar qualquer formulação de negação fora da lista de uma única frase fixa.

**Correção:** os `includes()` literais foram substituídos por três regexes (`DANGEROUS_CARGO_PATTERN`, `RETURN_PATTERN`, `NEGATION_PATTERN`) aplicados sobre o texto normalizado (`toLowerCase()` + remoção de diacríticos via `normalize('NFD')`), cobrindo singular/plural e as formulações de negação mais prováveis (`não é elegível`, `não pode`, `não é possível`, `vedado`, `proibido`, `exceção`, etc.). Isso reduz o problema, mas **não o elimina**: regex continua sendo um proxy sintático para uma checagem semântica (negação), e uma formulação totalmente nova de negação ainda poderia escapar. Ver ressalva na seção 5.

---

## 4. Versão final (corrigida)

```ts
export function validateResponse(raw: unknown): StructuredResponse {
  const candidate = typeof raw === 'string' ? safeJsonParse(raw) : { ok: true as const, value: raw };

  if (!candidate.ok) {
    logger.warn({ raw }, 'response-validator: resposta rejeitada — JSON inválido');
    return SAFE_FALLBACK_RESPONSE;
  }

  const schemaResult = StructuredResponseSchema.safeParse(candidate.value);
  if (!schemaResult.success) {
    const reason = schemaResult.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    logger.warn({ reason, raw: candidate.value }, 'response-validator: resposta rejeitada — schema inválido');
    return SAFE_FALLBACK_RESPONSE;
  }

  const response = schemaResult.data;

  if (violatesDangerousCargoReturnGuardrail(response.answer)) {
    logger.warn(
      { answer: response.answer },
      'response-validator: resposta bloqueada — guardrail carga-perigosa+devolução (negativa obrigatória ausente)'
    );
    return SAFE_FALLBACK_RESPONSE;
  }

  return response;
}
```

Código completo em [`src/services/response-validator.ts`](../../../../novatech-assistant/src/services/response-validator.ts). 11 testes unitários em [`tests/unit/response-validator.test.ts`](../../../../novatech-assistant/tests/unit/response-validator.test.ts) comprovam que:
- schema rejeita campos extras e `source_document` em branco;
- `validateResponse` retorna `SAFE_FALLBACK_RESPONSE` (não os dados originais) quando o schema falha, quando o JSON é inválido, e quando o guardrail de carga perigosa é violado — ou seja, o bloqueio é comportamental, não apenas um log.

---

## 5. Prompt (probabilístico) vs. código (determinístico)

| Camada | O que faz | Garantia |
|---|---|---|
| **Prompt** (`prompts/system-prompt.md`) | Instrui o modelo a sempre preencher `source_document` e a negar devolução de carga perigosa | **Probabilística** — o modelo pode "esquecer" a instrução; é exatamente essa falha que os 12% de respostas incorretas (mencionados no cenário) incluem |
| **`response-validator.ts`** | Valida o JSON contra o schema Zod (`.strict()`) e roda os 2 guardrails de regex sobre o `answer` | **Determinística** — mesmo input sempre produz mesmo resultado; roda sempre, independente do modelo ter "seguido" a instrução ou não |

O prompt reduz a *frequência* do problema; o código no `response-validator.ts` é o que impede que uma resposta ruim chegue ao atendente, porque **não depende do modelo ter se comportado bem** — ele verifica o resultado depois do fato. Isso não elimina risco residual: o regex do guardrail 2 é uma aproximação sintática de uma checagem semântica (negação), então uma formulação de negação totalmente fora do padrão coberto ainda poderia escapar, ou uma resposta legítima com fraseado incomum poderia ser bloqueada por engano (falso positivo). Esse risco residual é aceitável porque o comportamento do harness em caso de dúvida é **falhar fechado** (bloquear e devolver a mensagem padrão), nunca falhar aberto.
