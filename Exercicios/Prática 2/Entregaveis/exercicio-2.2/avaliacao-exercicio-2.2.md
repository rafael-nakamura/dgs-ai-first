# Avaliação — Exercício 2.2: Implementação com SDD

**Avaliador:** Claude Sonnet 4.6  
**Data:** 2026-06-26  
**Participante:** Desenvolvedor Pleno  
**Artefatos avaliados:**
- `exercicio-2.2-entregavel.md`
- `code-review-retry.md`
- `novatech-assistant/specs/query-endpoint/tasks.md`
- `novatech-assistant/src/functions/query/validator.ts`
- `novatech-assistant/src/functions/query/handler.ts`
- `novatech-assistant/src/functions/query/response-builder.ts`

---

## Score Final: 3.0 / 3.0 — Aprovado com Distinção

| Dimensão | Score | Justificativa |
|----------|-------|---------------|
| D1 — Domínio Conceitual | 3 | SDD aplicado corretamente (plan → tasks → código), ADRs referenciadas, nuance por projeto |
| D2 — Uso de Ferramentas | 3 | Prompt específico, iteração documentada, output v0 preservado, revisão real do Copilot |
| D3 — Qualidade do Entregável | 3 | tasks.md completo, código funcional, revisão crítica com 5 problemas reais |
| D4 — Pensamento Crítico | 3 | Impacto real justificado para cada problema; review extra do retry.ts |
| D5 — Aplicabilidade ao Projeto | 3 | ADR-0002 e ADR-0003 referenciadas corretamente; Anexo C respeitado; linguagem NovaTech |

---

## D1 — Domínio Conceitual: 3

**O que demonstra domínio sólido:**

O exercício aplica SDD na sequência correta: parte do `plan.md` existente, converte em tasks com ID, critérios de aceite verificáveis, dependências explícitas e estimativa. A diferença entre "Cada task deve tocar no máximo 1–2 arquivos" e "tasks grandes e interdependentes" está clara nos critérios de aceite, que especificam comportamentos testáveis ("POST sem campo `question` retorna 400") em vez de afirmações vagas ("endpoint funciona").

A conexão com o Cenário 1 vai além do protocolo — cita aprendizados concretos do protótipo que influenciam as decisões de produção:
- Chunking de tabelas → overlap no pipeline de ingestão
- Context budget de ~12.500 tokens → calibrado com dados reais (ADR-0002)
- `vigente` como booleano indexado → decisão originada de falsos positivos no protótipo (ADR-0003)

**Nenhum ponto de atenção.**

---

## D2 — Uso de Ferramentas: 3

**Evidência de Claude:**

O prompt para Claude foi específico: listou as regras de atomicidade, o estilo de critério de aceite, e solicitou dependências explícitas para identificar paralelismo. Mais importante: após a primeira versão, o participante solicitou uma segunda rodada com role-play de Tech Lead, e os dois problemas apontados pelo Claude foram reais:

1. Critério de TASK-Q-002 era vago ("body inválido retorna erro" → ajustado para códigos HTTP por tipo de exceção)
2. TASK-Q-006 tinha dependência transitiva faltando (`QueryRequest` vem de TASK-Q-001)

Ambas as iterações produziram mudanças substantivas, não cosméticas.

**Evidência do Copilot:**

O output v0 de `handler.ts` está preservado no entregável com os 5 problemas anotados inline. Isso é evidência real de geração → avaliação → reescrita. O `validator.ts` gerou-se correto na primeira tentativa — afirmar isso em vez de inventar problemas inexistentes demonstra honestidade.

**Bônus não exigido:** `code-review-retry.md` documenta uma segunda sessão de revisão de código Copilot (`src/shared/retry.ts`), com 4 problemas adicionais, dois deles arquiteturalmente relevantes (*thundering herd* no jitter e retry cego de 4xx).

---

## D3 — Qualidade do Entregável: 3

**`tasks.md` — Completo e machine-readable:**

- 8 tasks com ID sequencial (`TASK-Q-001` a `TASK-Q-008`)
- Diagrama de dependências em ASCII com fases explícitas (Phase 1–5)
- Tabela de verificação com arquivo, atomicidade, verificabilidade e gate (`npm test`)
- Critérios de aceite com casos de borda: `question` vazia, `question` > 1.000 chars, `conversationHistory` com 7 itens (deve limitar a 6), chunks com `vigente: false`

**`validator.ts` — Correto:**

- Zod com `.safeParse()`, mensagem de erro extraída de `result.error.issues[0].message`
- Lança `ValidationError` explícito (tipado) em vez de `Error` genérico
- JSON inválido capturado no `try/catch` separado com mensagem específica
- Sem `console.log` ou `console.error`

**`handler.ts` (v1 revisado e v2 final) — Correto:**

- `logger.child({ invocationId })` — child logger por request, não logger global
- `buildErrorResponse` com mapeamento por tipo: 400/404/422/502/500
- `jsonBody` em vez de `body: JSON.stringify(...)` — Content-Type automático no Azure Functions v4
- `authLevel: 'function'`
- Log de `durationMs` e `status` ao final de cada request (inclusive no catch)
- Sem stack trace exposto nas respostas de erro

**Ponto de atenção (não penalizante):**

`types.ts` define `QueryRequest` como interface manual que duplica os campos do schema Zod. O critério de aceite de TASK-Q-001 exige `z.infer<typeof queryRequestSchema>` como única fonte de verdade. Na prática, a interface e o schema concordam — não há divergência de tipos — mas a duplicação é dívida técnica que poderia divergir em refatorações futuras. Recomendação: exportar o tipo derivado de `validator.ts`:

```typescript
// validator.ts
export type QueryRequest = z.infer<typeof queryRequestSchema>;
```

E remover a interface manual de `types.ts`.

---

## D4 — Pensamento Crítico: 3

**Os 5 problemas do `handler.ts` v0 são todos reais:**

| # | Problema | Por que é real, não inventado |
|---|----------|-------------------------------|
| 1 | `console.log` em vez de pino | Azure Functions captura stdout como texto não estruturado — quebra correlação por `invocationId` no Application Insights |
| 2 | Sem `Content-Type` | Azure Functions v4: `body: JSON.stringify()` não define header; `jsonBody:` define automaticamente. Clientes como Bot Framework SDK checam antes de parsear |
| 3 | `catch` genérico → 500 para `ValidationError` | 4xx vira 5xx: polui alertas de erro de servidor, quebra retry logic do cliente (clientes não retentam 4xx) |
| 4 | Body completo serializado no log | `question` pode conter dados de SLAs de clientes. Logar em Application Insights cria vetor de exposição — referenciado diretamente no contexto NovaTech/Confluence da análise MCP 2.1 |
| 5 | `authLevel: 'anonymous'` | Produção sem autenticação — qualquer HTTP request aceito sem credencial |

A severidade foi classificada corretamente: #1 e #3 como Alta (bloqueantes para PR), #2/#4/#5 como Média (recomendados no mesmo PR). A justificativa do impacto de #3 é particularmente madura — menciona métricas de SRE e retry logic do cliente.

**`code-review-retry.md` — análise adicional de alta qualidade:**

O review do `retry.ts` vai além do exigido. O problema #1 (jitter eliminado pelo cap antes de ser somado — *thundering herd*) é um bug sutil que a maioria dos reviewers perderia. A solução proposta (aplicar o cap na exponential antes de somar o jitter) é tecnicamente correta. O problema #2 (retry cego de `UpstreamError` independente do código HTTP real) tem implicações reais de quota de API — correto identificar 401 e 404 como erros permanentes que não devem ser retriados.

---

## D5 — Aplicabilidade ao Projeto: 3

**Conexão com decisões do Cenário 1:**

- ADR-0002 citada 3 vezes no tasks.md: context budget de ~12.500 tokens, histórico limitado a 3 turnos, calibrado com dados reais do protótipo
- ADR-0003 citada 2 vezes: `vigente eq true` como filtro obrigatório em toda query do AI Search; validação defensiva no prompt-builder além do filtro de busca
- Protótipo do Cenário 1 (Dev 1.3) explicitamente conectado: dois aprendizados concretos — problema de chunking de tabelas e problema de falsos positivos com filtro por data

**Linguagem do domínio:**

- "SLA Gold", "NovaTech", "logística", "carga perigosa", "devoluções" — fixture de domínio real no TASK-Q-008
- `source_document`, `section`, `vigente` — campos da ontologia do projeto, não nomes genéricos

**Estrutura Anexo C:**

Todos os paths estão corretos:
- `src/functions/query/` — handler e validator
- `specs/query-endpoint/` — tasks.md
- `src/shared/` — logger, errors, retry
- `src/services/` — completion, search, prompt-builder, query-service

---

## Resumo para o participante

O exercício está completo em todos os critérios. Os três artefatos principais (tasks.md, código, revisão crítica) são utilizáveis sem esclarecimentos adicionais por outro membro do time.

**Único ponto de melhoria:** eliminar a interface `QueryRequest` manual de `types.ts` e exportar o tipo derivado do schema Zod em `validator.ts`. Não impacta o score, mas fecha um risco de divergência futura.

**Destaque:** a análise do `retry.ts` no `code-review-retry.md` não era obrigatória e demonstra visão de produção além do escopo do exercício — o problema do *thundering herd* no jitter é o tipo de detalhe que causa incidentes reais.
