# Comparação — Code Review Pessoal vs. Code Review IA

**Arquivo revisado:** `novatech-assistant/src/functions/feedback/handler.ts`
**Fontes comparadas:** `Code-review-pessoal.md` (revisão manual) vs. `Code-review-ia.md` (revisão gerada por IA)

---

## 1. Metodologia de cada revisão

- **Revisão pessoal:** análise do arquivo `handler.ts` isolado, comparando diretamente com as regras textuais do `AGENTS.md`.
- **Revisão IA:** além do `AGENTS.md`, a IA também leu os arquivos irmãos já existentes no repositório — `feedback/validator.ts`, `query/handler.ts`, `query/validator.ts`, `query/response-builder.ts`, `health/handler.ts` e todo o `src/shared/*` (`config.ts`, `logger.ts`, `errors.ts`, `retry.ts`, `types.ts`). Essa diferença de escopo foi o principal fator que ampliou o número de achados da IA: vários problemas só ficam visíveis quando se sabe que já existe uma implementação de referência (`query/handler.ts`) e uma infraestrutura pronta (validador, logger, erros, retry, tipos) que o `feedback/handler.ts` deveria estar usando e não usa.

---

## 2. Achados em comum (confirmados pelas duas revisões)

| Achado | Revisão Pessoal | Revisão IA | Categoria (consenso) |
|---|---|---|---|
| `any` implícito/explícito no corpo da requisição (linha 7) | Item 1 | V4 / V3 / S4 | Violação AGENTS.md |
| `require` dinâmico do Cosmos (linha 19) | Item 2 | V1 | Violação AGENTS.md |
| Falta de retry com backoff na chamada ao Cosmos DB | Item 3 | V5 | Violação AGENTS.md |
| Uso de `console.log` em vez de `pino` (linha 17) | Item 4 | V2 | Violação AGENTS.md |
| E-mail do atendente logado (linha 17) | Item 5 | S1 | Segurança |
| Falta de validação de dados (`rating`, `comment`) (linha 9) | Item 6 | B1 / B2 | Bug potencial |
| instanciado a cada invocação, em vez de reaproveitar uma instância única (impacto em latência/conexões sob carga)|
| Falta de sanitização de campos livres (`comment`) antes da persistência, com risco de payloads maliciosos armazenados e futuramente renderizados sem escaping em algum painel administrativo|
|

**Todos os 8 pontos da revisão pessoal foram confirmados pela revisão da IA** — não houve nenhum falso positivo entre eles nem nenhum ponto da revisão manual que a IA tenha discordado ou deixado de identificar.

---

## 3. Achados exclusivos da revisão IA

A revisão da IA identificou **14 pontos adicionais** que não constavam na revisão pessoal, divididos em três grupos:

### 3.1 Só visíveis por conhecer o padrão já estabelecido no projeto (motivo mais relevante da diferença)

- **V3** — Já existe `feedback/validator.ts` com `validateRequest()` pronto (Zod) especificamente para este endpoint, e ele simplesmente não é chamado. A revisão pessoal identificou a *ausência* de validação (item 1/6), mas não tinha como saber que a validação *já estava implementada* em outro arquivo do próprio módulo — achado só possível lendo os arquivos vizinhos.
- **V7** — O objeto persistido usa `rating`/`attendantEmail`, campos que não existem no contrato de domínio (`FeedbackRequest` em `shared/types.ts`, que define `queryId`, `isCorrect`, `comment`) nem no schema Zod do validador existente. Ou seja, o handler não só carece de validação — ele diverge do próprio contrato de dados que o time já definiu para feedback.
- **V6** — Nenhum uso das classes de erro de `shared/errors.ts`, nem do padrão try/catch + `buildErrorResponse` usado em `query/handler.ts`.
- **V9** — Resposta em texto plano (`'OK'`) em vez de `jsonBody` estruturado, quando `FeedbackResponse` já está definida em `shared/types.ts` e o padrão do projeto (`query`, `health`) sempre responde com `jsonBody`.
- **V8** — `COSMOS_CONNECTION_STRING` lido direto de `process.env`, sem passar pela validação central via Zod que `shared/config.ts` aplica a todas as outras variáveis de ambiente do projeto.
- **V10 / S2** — `app.http` não declara `authLevel` nem `route`, ao contrário de todos os outros handlers do projeto. Isso tem uma implicação de segurança real: no modelo de programação v4 do Azure Functions, a ausência de `authLevel` assume `anonymous` por padrão — diferente do endpoint `query`, que exige `authLevel: 'function'`. Esse é o achado de segurança mais significativo de toda a comparação, pois sugere que o endpoint de feedback pode estar exposto publicamente sem autenticação, e não foi cogitado na revisão manual.

### 3.2 Detalhamento adicional de um problema já apontado (aprofundamento, não achado novo)

- **B4 / B5** — A ausência de validação (já apontada na revisão pessoal) tem uma consequência concreta que a IA detalhou: nem `request.json()` nem `container.items.create()` estão em `try/catch`, então qualquer erro (JSON inválido, throttling do Cosmos, indisponibilidade) sobe sem tratamento, sem log estruturado e sem resposta amigável.
- **B3** — `queryId` não validado (nem UUID, nem existência), permitindo registros de feedback órfãos.
- **B8** — A função sempre responde `200 OK`, mesmo com dados potencialmente inválidos, mascarando erros do lado do cliente.

### 3.3 Boas práticas de implementação (menor impacto, mas relevantes)

- **B7** — Ausência de checagem antecipada da env var `COSMOS_CONNECTION_STRING`.

---

## 4. Achados exclusivos da revisão pessoal

Nenhum. Todos os pontos da revisão manual foram cobertos (e detalhados) pela revisão da IA.

---

## 5. Diferença de escala

| | Revisão Pessoal | Revisão IA |
|---|---|---|
| Violações do AGENTS.md | 4 | 10 |
| Problemas de segurança | 1 | 4 |
| Bugs potenciais | 3 | 8 |
| **Total** | **8** | **22** |

---

## 6. Conclusão

A revisão manual acertou na essência: identificou corretamente os problemas mais óbvios e visíveis apenas lendo o arquivo isolado (tipagem `any`, `require` dinâmico, ausência de retry, `console.log`, vazamento de e-mail em log, falta de validação). Nenhum desses pontos foi contestado pela IA.

A diferença de escala (6 vs. 22 achados) não vem de a IA ser "mais rigorosa" na leitura do mesmo arquivo, e sim de ela ter tido acesso e comparado o `handler.ts` com o restante do código do projeto. Isso expôs o achado mais importante de toda a comparação, que só é visível dessa forma: **o projeto já resolveu este problema em outro lugar** (`feedback/validator.ts`, `shared/logger.ts`, `shared/errors.ts`, `shared/retry.ts`, `shared/types.ts`, e o exemplo de referência `query/handler.ts`), e o `feedback/handler.ts` foi implementado do zero, ignorando toda essa infraestrutura e até divergindo do contrato de dados (`rating`/`attendantEmail` vs. `isCorrect`) já definido pelo time.

**Recomendação prática:** em revisões de código futuras, vale a pena, sempre que possível, revisar o arquivo no contexto do módulo/domínio ao qual ele pertence (arquivos vizinhos, `shared/`, endpoints análogos), e não apenas isoladamente — como demonstrado aqui, isso muda substancialmente a profundidade dos achados, especialmente para identificar duplicação de esforço, desvio de contrato de dados e inconsistência de padrões entre módulos do mesmo projeto.
