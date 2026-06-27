# Skill: Testing Patterns

**Nível:** Domain
**Quando usar:** Ao criar testes unitários ou de integração
**Depende de:** `foundation/typescript-conventions`

---

> A ser detalhado pelo QA (Exercício 2.3).

## Regras prescritivas

- Nomenclatura: `describe('ModuleName', () => { it('should [behavior] when [condition]') })`
- Estrutura: arrange / act / assert explícitos em todo teste
- Assertions específicas — nunca `toBeDefined()` ou `toBeTruthy()` sozinhos
- Mocking: `msw` para HTTP externo, factories para dados de teste
- Fixtures: `tests/fixtures/` com chunks, queries e respostas esperadas reutilizáveis

## Proibido

- Acesso a serviços reais (Azure AI Search, Azure OpenAI)
- Dependência de ordem de execução entre testes
- Dados hardcoded inline nos testes (use fixtures)
