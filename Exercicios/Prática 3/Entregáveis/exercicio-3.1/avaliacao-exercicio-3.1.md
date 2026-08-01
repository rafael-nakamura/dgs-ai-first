# Avaliação do Exercício 3.1 — Desenvolvedor

> **Papel:** Desenvolvedor
> **Cenário:** 3 — Governança e Validação
> **Exercício:** 3.1 — Structured output e verificações determinísticas (harness de código)
> **Entregável avaliado:** `Exercicios/Prática 3/Entregáveis/exercicio-3.1/response-validator-code-review.md`, `novatech-assistant/src/services/response-validator.ts`, `novatech-assistant/tests/unit/response-validator.test.ts`
> **Avaliador:** Claude (chat), seguindo `avaliacao-foundation.md` + `avaliacao-desenvolvedor.md`

---

### Resumo

Entregável forte, acima do nível pedido pelo exercício. O schema Zod usa `.strict()`, `.trim()` e limites numéricos corretos; os dois guardrails bloqueiam de fato (retornam `SAFE_FALLBACK_RESPONSE`, não apenas logam); e o code review identifica **4 problemas reais** (o dobro do mínimo exigido), incluindo o próprio anti-padrão que a skill de avaliação lista como red flag ("guardrail que só loga"), corrigindo-o explicitamente na v2. A distinção probabilístico/determinístico é bem articulada e inclui uma discussão honesta de risco residual — algo que o exercício não exigia, mas que eleva a qualidade da análise.

### Scores por Dimensão

| Dimensão | Score | Justificativa |
|----------|-------|----------------|
| D1 — Domínio Conceitual | 3 | A seção 5 do code review não apenas define prompt (probabilístico) vs. código (determinístico) genericamente — conecta o conceito ao dado concreto do cenário ("os 12% de respostas incorretas... incluem exatamente essa falha") e articula por que o harness deve "falhar fechado" em caso de ambiguidade regex. É domínio específico ao projeto, não uma definição de manual. |
| D2 — Uso de Ferramentas | 3 | Evidência clara de geração + revisão crítica com os dois papéis distintos: o rascunho v1 é atribuído explicitamente ao Copilot (com o prompt usado) e mantido no documento para comparação; o Claude é usado depois para uma segunda passada que encontra falhas reais na v1 e as corrige na v2. Não há aceitação acrítica do output do Copilot. |
| D3 — Qualidade do Entregável | 3 | Código completo, correto e específico à NovaTech (usa os IDs de documento reais do Anexo A — `POL-001`, `FAQ-Atendimento`). Verificação estática confirma que é funcional: o alias `@/shared/logger` resolve para `src/shared/logger.ts` (existe, exporta `logger` via pino), o path mapping `@/*` está corretamente declarado em `tsconfig.json`, e os 11 testes em Vitest exercitam schema e os dois guardrails, incluindo casos de acento/caixa e "menciona carga perigosa sem falar de devolução" (evita falso positivo). *Ressalva metodológica:* não foi possível executar `npm test` neste ambiente porque `package.json` trava em `@azure/openai@^1.0.0` (versão inexistente no registry) — mas essa dependência já existia antes deste exercício (commit do cenário 2) e não foi tocada pelo participante, portanto não é penalizada. |
| D4 — Pensamento Crítico | 3 | Identifica 4 problemas reais na própria revisão (o pedido era 2): (1) guardrails que só logam e deixam a resposta original passar — exatamente a armadilha que a skill de avaliação usa como critério de corte para D3 ≤ 2 caso não seja pega; (2) `.strict()` ausente permitindo vazamento silencioso de campos extras; (3) `min(1)` não pega string só com espaço; (4) regex frágil a variações de acento/plural/formulação de negação. Nenhum problema parece inventado — todos têm exemplo concreto e correção testável. Adicionalmente, reconhece o risco residual do regex após a correção, em vez de declarar o problema "resolvido" — sinal de análise madura, não superficial. |
| D5 — Aplicabilidade ao Projeto | 3 | Segue a convenção de logging do AGENTS.md (`pino`, nunca `console.log`), usa exatamente os 2 guardrails formalizados no cenário 2 (fonte obrigatória; carga perigosa + devolução), coloca o módulo no caminho correto (`/src/services/response-validator.ts`, conforme Anexo C) e referencia o `system-prompt.md` versionado (ADR-0002) como a camada probabilística complementar. Não cita a ADR-0002 pelo nome, mas essa conexão explícita é exigida para o Tech Lead 3.1, não para o Dev 3.1 — não é penalizado aqui. |

**Score do exercício: 3.0**

### Verificação de Armadilhas

O exercício 3.1 do Desenvolvedor não lista uma tabela de "armadilhas obrigatórias" (essas aparecem no 3.2). Mas a `avaliacao-foundation.md` define uma regra de corte específica para este exercício: *"Código que deveria bloquear respostas inválidas mas só loga (Dev 3.1, TL 3.1) → D3 ≤ 2."*

| Armadilha (implícita na rubrica) | Identificada? |
|---|---|
| Guardrail que só loga em vez de bloquear (armadilha comum ao gerar este tipo de código com IA) | **Sim** — identificada como "Problema 1 — o mais grave" no próprio code review, com a causa raiz exata (`return result.data` incondicional) e corrigida para retornar `SAFE_FALLBACK_RESPONSE` em toda falha. |
| Schema aceita campos extras silenciosamente (mencionado no enunciado como exemplo do que o code review deveria achar) | **Sim** — Problema 2, corrigido com `.strict()`. |

### Pontos Fortes

- O code review vai além do mínimo pedido (4 problemas em vez de 2), e cada um vem com exemplo concreto de payload que quebraria a v1 — não são observações abstratas.
- A escolha de manter a v1 "ruim" no documento lado a lado com a v2 corrigida torna o code review auditável: qualquer revisor consegue confirmar que os problemas apontados de fato existiam no código gerado.
- Honestidade sobre limitação residual do regex de negação (seção 5) em vez de vender a solução como definitiva — postura correta para um guardrail em produção.

### Pontos de Melhoria

- Poderia citar a ADR-0002 explicitamente ao mencionar o `system-prompt.md`, fechando o loop com o cenário 1 (não é exigido para o Dev 3.1, mas reforçaria D5 caso o exercício evolua para o nível do Tech Lead).
- O regex `NEGATION_PATTERN` cobre boas variações, mas não há teste cobrindo uma negação com "não" separado por múltiplas palavras da confirmação (ex.: "não, infelizmente, cargas perigosas... não podem ser devolvidas" com uma primeira negativa cortada por vírgula) — não é uma lacuna grave dado o escopo do exercício, mas seria o próximo caso de teste a adicionar.
- Validar (mesmo que manualmente, dado o bloqueio de dependência do ambiente) que `npm run test:coverage` atinge os 80% mínimos exigidos pelo AGENTS.md para este módulo específico, já que a suíte de 11 testes é boa mas a cobertura não foi medida.

### Classificação

**Aprovado com distinção (2.5–3.0)**

### Tópicos da Trilha para Reforço

Não aplicável — score ≥ 2.5.
