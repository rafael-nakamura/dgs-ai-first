# Avaliação do Exercício 3.2 — Desenvolvedor

> **Papel:** Desenvolvedor
> **Cenário:** 3 — Governança e Validação
> **Exercício:** 3.2 — Revisão crítica de código gerado por IA
> **Entregável avaliado:** `Exercicios/Prática 3/Entregáveis/exercicio-3.2/Code-review-pessoal.md`, `Code-review-ia.md`, `Comparacao-code-review.md`, e o código reescrito (`novatech-assistant/src/functions/feedback/handler.ts`, `src/shared/cosmos-client.ts`, `src/shared/config.ts`, `tests/unit/feedback-handler.test.ts`, `tests/unit/cosmos-client.test.ts`)
> **Avaliador:** Claude Code, seguindo `avaliacao-foundation.md` + `avaliacao-desenvolvedor.md`

---

### Resumo

Entregável muito forte na análise crítica e na reescrita, com uma lacuna pontual mas relevante no uso de ferramentas: a revisão pessoal identifica os 4 problemas obrigatórios antes de usar o Claude, o Claude é usado de forma genuinamente crítica (não redundante — expande de 8 para 22 achados, todos justificados por ter lido os módulos vizinhos do projeto), a comparação é honesta sobre a assimetria de escopo entre as duas revisões, e o código reescrito resolve integralmente as 4 violações obrigatórias e mais 18 problemas adicionais, verificado como funcional (6/6 testes passam). Porém, a Tarefa 3 do enunciado pede explicitamente a reescrita **usando o GitHub Copilot**, e não há no entregável nenhuma evidência (prompt, atribuição, nota) de que o Copilot foi usado nessa etapa — ao contrário do Exercício 3.1, onde a v1 do Copilot foi explicitamente atribuída e mantida no documento. Isso aciona a regra de corte da Foundation para D2.

### Scores por Dimensão

| Dimensão | Score | Justificativa |
|----------|-------|----------------|
| D1 — Domínio Conceitual | 3 | A seção 5/6 do `Comparacao-code-review.md` não apenas lista as diferenças, mas explica *por que* elas existem: a IA encontrou 14 pontos a mais porque leu `feedback/validator.ts`, `query/handler.ts`, `shared/*` e comparou contra um padrão já estabelecido — não porque é "mais rigorosa" lendo o mesmo arquivo isolado. Essa distinção (achado por leitura isolada vs. achado por conhecimento de contexto do projeto) é específica e correta, não uma generalização de manual. |
| D2 — Uso de Ferramentas | 1 | **Regra de corte aplicada:** a tarefa exige explicitamente "Usando o GitHub Copilot, reescreva o módulo" (passo 3 do enunciado), e a `avaliacao-foundation.md` estabelece que "Exercício com Copilot sem evidência de geração/revisão → D2 ≤ 1". Não há, em nenhum dos arquivos do entregável (`Code-review-pessoal.md`, `Code-review-ia.md`, `Comparacao-code-review.md`, `tasks.md`), qualquer menção, prompt ou atribuição de que o Copilot foi usado para gerar a versão corrigida do `handler.ts` — a única menção ao Copilot no diretório é retrospectiva, referindo-se à v1 *problemática* que o Copilot gerou originalmente (dada pelo enunciado), não à correção. Isso contrasta com o Exercício 3.1, onde a v1 do Copilot foi explicitamente atribuída e preservada lado a lado com a correção. O uso do Claude, em si, é exemplar (ver D1/D4) — mas não substitui a evidência de Copilot que o passo 3 exige. |
| D3 — Qualidade do Entregável | 3 | Verifiquei o código diretamente: os 6 testes novos (`feedback-handler.test.ts`, `cosmos-client.test.ts`) passam (`npx vitest run` → 6/6). O `npx tsc --noEmit` mostra erro em `cosmos-client.ts` apenas por `@azure/cosmos` não estar fisicamente instalado no ambiente (pacote ausente em `node_modules`, mesmo problema de bloqueio de `npm install` já documentado no Exercício 3.1 por causa do pin inválido `@azure/openai@^1.0.0`) — não é um erro de tipo no código do participante, e isso é divulgado com honestidade em `specs/feedback-api/tasks.md`. O handler reescrito resolve as 4 violações obrigatórias e reaproveita corretamente toda a infraestrutura já existente do projeto (`validateRequest`, `logger.child`, `withRetry`, `ValidationError`/`UpstreamError`, `FeedbackResponse` tipado, `authLevel`/`route`), indo além do mínimo pedido. |
| D4 — Pensamento Crítico | 3 | Os 4 problemas obrigatórios (`as any` sem Zod, `console.log` vs. pino, `require` dinâmico, `attendantEmail` logado) estão todos presentes na análise própria (`Code-review-pessoal.md`, itens 1, 2, 4 e 5), feita antes do Claude — atende ao critério de calibração para score 3 em D4. A comparação com o Claude é honesta e não cai no red flag "concordamos em tudo": reconhece explicitamente que a IA achou 14 pontos a mais e que a revisão pessoal não teve nenhum achado exclusivo, sem inflar os próprios acertos nem inventar divergências. |
| D5 — Aplicabilidade ao Projeto | 3 | O código reescrito não é uma reescrita genérica — segue exatamente o padrão já estabelecido por `query/handler.ts` (mesma estrutura de `try/catch`, `logger.child`, `authLevel: 'function'`), corrige o desalinhamento de contrato de dados identificado (`rating`/`attendantEmail` → `queryId`/`isCorrect`/`comment`, conforme `shared/types.ts` já definido no cenário 2) e atualiza `specs/feedback-api/tasks.md` marcando os critérios de aceite atendidos com notas honestas sobre o que não pôde ser verificado (gate de build/coverage bloqueado por dependência pré-existente, fora do escopo). |

**Score do exercício: 2.6**

### Verificação de Armadilhas

| Armadilha obrigatória | Identificada na análise própria (antes do Claude)? |
|---|---|
| `as any` sem validação Zod | **Sim** — item 1 do `Code-review-pessoal.md` |
| `console.log` em vez de pino | **Sim** — item 4 |
| `require` dinâmico | **Sim** — item 2 |
| `attendantEmail` (dado pessoal) logado | **Sim** — item 5 |

Os 4 problemas obrigatórios foram identificados na análise própria, antes de recorrer ao Claude — não há corte de D4 aplicável.

### Pontos Fortes

- A comparação é o ponto mais forte do entregável: em vez de listar achados lado a lado sem análise, explica a causa-raiz da diferença de escala (6 vs. 22 achados) — o Claude leu os módulos irmãos do projeto (`feedback/validator.ts`, `shared/*`, `query/handler.ts`) e por isso encontrou problemas estruturais (desalinhamento de contrato de dados, ausência de `authLevel`) que não são visíveis lendo o arquivo isolado.
- O código reescrito resolve de fato todos os achados de segurança e das violações do AGENTS.md, e a verificação que fiz (rodando os testes e o `tsc --noEmit`) confirma que o handler funciona e que os únicos erros de tipo remanescentes vêm de uma limitação de ambiente pré-existente, não do código do participante.
- `specs/feedback-api/tasks.md` foi atualizado com honestidade metodológica equivalente à do Exercício 3.1 — reconhece o que não pôde ser executado (gate `npm run build`/`test:coverage`) em vez de marcar tudo como concluído.

### Pontos de Melhoria

- **Principal:** documentar explicitamente o uso do GitHub Copilot na Tarefa 3 (prompt usado, e idealmente uma versão intermediária antes da revisão final), da mesma forma que o Exercício 3.1 atribuiu a v1 ao Copilot. Sem isso, não é possível diferenciar se o passo 3 do enunciado foi de fato executado com a ferramenta pedida ou reescrito diretamente — isso é o único fator que impede a nota de distinção plena no exercício.
- O schema Zod de `feedback/validator.ts` não usa `.strict()` (diferente do `StructuredResponseSchema` do Exercício 3.1) — não é um bug, pois campos extras simplesmente não são usados na construção do `doc` persistido, mas quebra a consistência de padrão entre os dois módulos do mesmo projeto.
- Não há teste cobrindo `comment` acima do limite de 500 caracteres (`z.string().max(500)`) nem um `comment: null` explícito — cobertura de borda menor, mas seria o próximo caso a adicionar dado que o enunciado pede atenção a esse tipo de validação.

### Classificação

**Aprovado com distinção (2.5–3.0)**

### Tópicos da Trilha para Reforço

- Documentação de evidência de uso de ferramentas (Copilot) em exercícios de harness engineering — reforçar o hábito de registrar prompt + output intermediário antes da revisão, como já foi feito corretamente no Exercício 3.1.
