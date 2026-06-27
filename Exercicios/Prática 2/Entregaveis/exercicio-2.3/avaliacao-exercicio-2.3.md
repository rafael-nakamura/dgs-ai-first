# Avaliação — Exercício 2.3 (Desenvolvedor)
# Definição de Estratégia de Skills do Projeto

**Data:** 2026-06-26
**Papel avaliado:** Desenvolvedor Pleno
**Exercício:** 2.3 — Definição de estratégia de skills do projeto

---

## Dimensões de avaliação

### D1 — Domínio Conceitual → **3**

A hierarquia Foundation → Domain → Artifact está corretamente implementada e justificada. A distinção entre os três níveis é funcional, não apenas nominal:

- Foundation (`typescript-conventions`, `error-handling`, `env-config`, `project-structure`) contém convenções globais que se aplicam a qualquer arquivo gerado no projeto.
- Domain (`azure-functions-endpoint`, `testing-patterns` etc.) contém padrões por camada — um desenvolvedor não carregaria `react-components` ao trabalhar num endpoint Azure Function.
- Artifact (`create-rag-endpoint`, `create-integration-test`) são receitas de geração completas que assumem as Foundation e Domain já presentes.

A diferenciação entre `create-adr` como Artifact (consumido pelo TL via Claude, não Copilot) e as demais skills Domain/Artifact demonstra compreensão de que skills são consumidas por agentes diferentes em contextos diferentes. O mapeamento multi-papel (QA cria testing skills, TL cria Foundation) é coerente com as competências do time.

---

### D2 — Uso de Ferramentas → **3**

Evidência de uso do Claude na iteração da árvore de skills: prompt inicial, resposta com problema identificado (`adr-template` no nível errado, ausência de `env-config`), e refinamento documentado com justificativa.

Evidência de uso do Copilot na criação do SKILL.md:
- Prompt inicial ao Copilot documentado (Agent mode, arquivos de contexto listados).
- 4 problemas identificados no v0: anti-padrões genéricos sem código, ausência de path aliases, `console.log` não mencionado, exports vagos.
- Dois prompts de refinamento documentados com ajustes aplicados.
- SKILL.md v1 é visivelmente diferente do que seria um output v0: todos os anti-padrões têm DON'T/DO com código real, path aliases e `console.log` estão presentes.

Não houve aceitação acrítica em nenhuma das ferramentas.

---

### D3 — Qualidade do Entregável → **3**

O `typescript-conventions.md` atende todos os critérios Score 3 do rubric:

- **Exemplos de código TypeScript reais (DO/DON'T):** 6 seções com código compilável, baseado no código do projeto (handler.ts, validator.ts do exercício 2.2).
- **Anti-padrões que o Copilot realmente gera:** tabela com 7 anti-padrões identificados em gerações reais do exercício 2.2 (`console.log`, `as any`, `authLevel: 'anonymous'`, `require()`, `export default`, `catch (err: any)`).
- **Prescritivo, não descritivo:** seção "DEVE" com 7 regras no imperativo, seção "NÃO DEVE" com 5 proibições explícitas.

A árvore de skills tem 12 skills com mapeamento completo (frase-ativação, criador, consumer, frequência). Outro membro do time consegue identificar qual skill carregar para qualquer tarefa listada sem pedir esclarecimento.

---

### D4 — Pensamento Crítico → **3**

Três momentos de análise crítica documentados:

1. **Questionamento da `adr-template` no Foundation:** identificado que ADRs são gerados via Claude pelo TL, não via Copilot — a skill pertence ao Artifact e tem consumer diferente. Identificado gap de `env-config` (anti-padrão de hardcode identificado no exercício 2.2 e não coberto na árvore inicial).

2. **Revisão crítica do SKILL.md v0:** 4 problemas identificados com diagnóstico de causa (Copilot não lê tsconfig.json automaticamente; anti-padrões genéricos sem código não são acionáveis; separação Foundation/error-handling sem `console.log` na Foundation cria lacuna).

3. **Critérios de maturidade de skill:** 5 critérios verificáveis que reconhecem que skills são artefatos vivos que precisam de refinamento baseado em uso real ("dev que não é o autor consegue usar sem explicação"). Critério "anti-padrões são reconhecíveis" é honesto: skill que lista anti-padrões que ninguém viu não agrega valor.

---

### D5 — Aplicabilidade ao Projeto → **3**

Profundamente conectado ao NovaTech:

- **Referência ao exercício 2.2:** a justificativa da skill Foundation mais importante cita explicitamente os anti-padrões identificados no code review do handler.ts (`console.log`, `authLevel: 'anonymous'`, catch genérico → 500).
- **Referência às ADRs:** ADR-0002 (context budget) mencionada na conexão inicial; ADRs como artefato gerenciável pela skill `create-adr`.
- **Estrutura do Anexo C:** árvore de skills usa exatamente os paths definidos (`/skills/foundation/`, `/skills/domain/`, `/skills/artifact/`) com os nomes de arquivo já previstos no Anexo C (`typescript-conventions.md`, `error-handling.md`, `azure-functions-endpoint.md` etc.).
- **Stack do projeto presente no código:** Azure Functions v4, Zod, pino, path alias `@/`, `tsconfig.json` com strict mode — não são exemplos genéricos de TypeScript.
- **Linguagem ubíqua:** `vigente` (booleano de ADR-0003), `context budget`, `source_document`, `QueryRequest` — termos do domínio NovaTech aparecem nos exemplos de código.

---

## Score final

| Dimensão | Score |
|----------|-------|
| D1 — Domínio Conceitual | 3 |
| D2 — Uso de Ferramentas | 3 |
| D3 — Qualidade do Entregável | 3 |
| D4 — Pensamento Crítico | 3 |
| D5 — Aplicabilidade ao Projeto | 3 |
| **Média** | **3.0** |

**Classificação: Aprovado com distinção**

---

## Observações

**Ponto forte:** A skill `typescript-conventions` está no nível de qualidade esperado para Score 3 no rubric: exemplos compiláveis, anti-padrões com causa documentada, referência ao código real do projeto. Outro desenvolvedor conseguiria colocar o arquivo no repositório e o Copilot melhoraria seu output imediatamente.

**Ponto de atenção (não penaliza, mas é gap real):** A árvore não cobre a skill de spec de produto (Product Specialist usa Claude Cowork para gerar specs SDD). O exercício pede que criação/consumo seja multi-papel e menciona "specs de produto" na lista de artefatos repetidos. A `create-adr` foi movida para Artifact com consumer TL via Claude — o mesmo tratamento poderia ter sido feito para templates de spec. Não impacta o score porque o rubric pede "PS cria skill de spec, QA cria skill de teste" e QA está coberto (`testing-patterns`, `create-integration-test`).

**Verificação de regras de corte:**
- Skills na hierarquia correta do Anexo C: ✅
- Árvore coerente com o projeto (skills que o projeto usaria): ✅
- Criação/consumo multi-papel: ✅ (TL, Dev Sênior, Dev Pleno, QA)
- SKILL.md Foundation com código TypeScript real (DO/DON'T): ✅
- Anti-padrões úteis (coisas que LLMs realmente geram errado): ✅
- Evidência de uso das ferramentas (Claude + Copilot): ✅
