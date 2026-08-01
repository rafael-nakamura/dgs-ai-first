# Code Review — `novatech-assistant/src/functions/feedback/handler.ts`

**Revisor:** Claude Code (IA)
**Data:** 2026-08-01
**Critérios usados:** `novatech-assistant/AGENTS.md` + consistência com os módulos irmãos já existentes no repositório (`src/functions/query/handler.ts`, `src/functions/query/validator.ts`, `src/functions/query/response-builder.ts`, `src/functions/health/handler.ts`, `src/functions/feedback/validator.ts` e `src/shared/*`).

> Observação importante: o projeto já possui toda a infraestrutura necessária para este endpoint ser implementado corretamente — `feedback/validator.ts` (Zod), `shared/logger.ts` (pino), `shared/errors.ts` (erros customizados) e `shared/retry.ts` (retry com backoff exponencial). O arquivo revisado não usa **nenhum** desses módulos, o que indica que foi gerado isoladamente (conforme o próprio comentário na linha 1: "gerado pelo Copilot") sem considerar o padrão já estabelecido pelo endpoint `query`.

---

## 1. Violações do AGENTS.md

| # | Linha(s) | Achado |
|---|---|---|
| V1 | 19 | `const { CosmosClient } = require('@azure/cosmos');` usa `require` dinâmico dentro da função. AGENTS.md exige "Imports estáticos no topo (nunca require dinâmico)". |
| V2 | 17 | `console.log(...)` é usado para logging. AGENTS.md exige `pino` e é explícito: "NUNCA usar `console.log`". O módulo `@/shared/logger.ts` (`logger`) já existe e é usado por `query/handler.ts`, mas não é importado aqui. |
| V3 | 7 | `await request.json() as any` — nenhuma validação com Zod é feita. AGENTS.md exige "Zod para input/output de todas as Azure Functions". Mais grave: já existe `feedback/validator.ts` com `validateRequest()` pronto e específico para este endpoint, e ele não é chamado. |
| V4 | 7 | Uso de `any` explícito para tipar o corpo da requisição. AGENTS.md exige `strict: true`, "sem `any` implícito" — o cast `as any` contorna a checagem de tipos que o `strict` mode deveria garantir, na prática anulando a proteção. |
| V5 | 9–15, 20–24 | Nenhum retry com backoff exponencial na chamada externa ao Cosmos DB. AGENTS.md: "Toda chamada externa ... deve ter retry com exponential backoff". O helper `withRetry()` de `@/shared/retry.ts` já existe e não é usado. |
| V6 | todo o arquivo | Nenhum uso das classes de erro de `src/shared/errors.ts` (`ValidationError`, `UpstreamError`, etc.) e nenhum log estruturado antes de propagar falhas — AGENTS.md exige "Usar custom errors de `src/shared/errors.ts`" e "Logar com pino antes de propagar erros". Não há sequer um `try/catch`. |
| V7 | 9–14 | O objeto `feedback` usa campos `rating` e `attendantEmail`, que **não existem** no contrato de domínio já definido em `@/shared/types.ts` (`FeedbackRequest` = `queryId`, `isCorrect`, `comment`) nem no schema Zod de `feedback/validator.ts`. O handler diverge do contrato estabelecido pelo próprio time, quebrando consistência entre tipos, validador e persistência. |
| V8 | 20 | `process.env.COSMOS_CONNECTION_STRING` é lido diretamente, sem passar pela validação central de variáveis de ambiente (`@/shared/config.ts`, que usa `envSchema.parse` via Zod para todas as demais integrações). |
| V9 | 26 | Resposta é texto plano (`body: 'OK'`) em vez de `jsonBody` estruturado. O padrão do projeto (`query/response-builder.ts`, `health/handler.ts`) sempre retorna `jsonBody`, e `FeedbackResponse` (`{ id, recorded }`) já está definido em `shared/types.ts` mas não é usado. |
| V10 | 29–32 | `app.http` não declara `authLevel` nem `route`, diferente de todos os outros handlers do projeto (`query` usa `authLevel: 'function'`, `route: 'query'`; `health` usa `authLevel: 'anonymous'`, `route: 'health'`). Inconsistência de padrão — e com implicação de segurança (ver S2 abaixo). |

---

## 2. Problemas de Segurança

| # | Linha(s) | Achado |
|---|---|---|
| S1 | 17 | O objeto `feedback` — que inclui `attendantEmail` — é serializado inteiro e logado via `console.log`. Isso viola diretamente a regra do AGENTS.md "Nunca logar dados pessoais (e-mail, nome)" e expõe o e-mail do atendente em logs (possivelmente persistidos/exportados sem os mesmos controles de acesso de dados pessoais). |
| S2 | 29–32 | Sem `authLevel` explícito, e considerando que o modelo de programação v4 do Azure Functions assume `anonymous` como padrão quando omitido, o endpoint `feedback` pode ficar acessível publicamente sem function key — diferente do endpoint `query`, que exige `authLevel: 'function'`. Isso permitiria que qualquer pessoa externa envie (ou "envenene") registros de feedback sem autenticação. |
| S3 | 7, 9–15 | Ausência total de validação/sanitização de input antes da persistência. Campos livres como `comment` podem conter payloads arbitrários (scripts, strings muito longas, etc.) que serão gravados sem restrição no Cosmos DB e futuramente exibidos em algum painel administrativo, criando risco de XSS armazenado ou de poluição/estouro de custo no banco. |
| S4 | 7 | O cast `as any` remove qualquer barreira de tipo em tempo de execução: campos extras enviados no corpo da requisição não são filtrados, então o cliente pode enviar qualquer propriedade adicional, que fica implicitamente aceita pelo fluxo (mesmo que não seja persistida agora, indica ausência de uma fronteira de confiança clara na entrada). |

---

## 3. Bugs Potenciais

| # | Linha(s) | Achado |
|---|---|---|
| B1 | 9–11 | `rating` não é validado — pode ser negativo, fora de uma faixa esperada (ex. 1–5), de tipo incorreto (string) ou `undefined`, e ainda assim será persistido. |
| B2 | 12 | `comment` pode chegar como `null`/tipo inesperado sem qualquer tratamento. |
| B3 | 10 | `queryId` não é validado (nem como UUID, nem quanto à existência da query referenciada), permitindo registro de feedback "órfão" ou malformado. |
| B4 | 7 | `request.json()` não está em `try/catch`. Se o corpo não for um JSON válido, a exceção não é tratada, resultando em erro 500 não controlado (sem log estruturado e sem resposta amigável ao cliente). |
| B5 | 24 | `container.items.create(feedback)` também não está em `try/catch`. Falhas do Cosmos DB (throttling 429, indisponibilidade, erro de rede) propagam sem tratamento, sem retry e sem mensagem clara — o atendente só verá uma falha genérica e o feedback é perdido silenciosamente. |
| B6 | 20 | `CosmosClient` é instanciado a cada invocação da function, em vez de uma instância singleton reaproveitada entre chamadas (fora do handler/módulo). Isso é ineficiente e pode aumentar latência/esgotar conexões sob carga — anti-padrão comum em Azure Functions. |
| B7 | 20 | Nenhuma validação de que `COSMOS_CONNECTION_STRING` existe antes do uso; se a env var não estiver configurada, o erro só aparece em runtime com mensagem pouco clara, ao contrário do padrão `config.ts` que falha rápido e de forma explícita via Zod no startup. |
| B8 | 26 | A função sempre responde `status: 200, body: 'OK'`, mesmo diante de dados incompletos ou inválidos (já que não há validação), mascarando problemas do lado do cliente que consome este endpoint. |

---

## Resumo

- **Violações do AGENTS.md:** 10
- **Problemas de segurança:** 4
- **Bugs potenciais:** 8

O achado mais relevante é estrutural: o endpoint já tem validador (Zod), tipos de domínio, logger, tratamento de erros e retry prontos no restante do projeto — nada disso foi reaproveitado. Recomenda-se reescrever `feedback/handler.ts` seguindo exatamente o padrão de `query/handler.ts` (validar com `validateRequest`, usar `logger.child`, `try/catch` com erros customizados, `withRetry` na chamada ao Cosmos DB, e resposta `jsonBody` tipada com `FeedbackResponse`), além de alinhar o schema de dados (`rating`/`attendantEmail`) com o contrato já definido em `shared/types.ts` e `feedback/validator.ts`, ou atualizar deliberadamente esse contrato caso os novos campos sejam realmente necessários.
