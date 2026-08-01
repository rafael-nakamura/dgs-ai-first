# Code Review Pessoal — `feedbackHandler`

**Arquivo revisado:** `novatech-assistant/src/functions/feedback/handler.ts`

---

## 1. Violação dos padrões em AGENTS.md

1. **Linha 7** — Definição da constante `body` no início do arquivo usando `any` implícito; deverá ser substituído pelo tipo específico esperado.
2. **Linha 19** — Não deverá ser utilizado import dinâmico (`require`); realizar a importação do tipo no início do arquivo, de modo estático.
3. **Chamada ao Cosmos DB** — Os padrões do projeto exigem retry para chamadas externas, o que não foi implementado na chamada ao banco Cosmos.
4. **Linha 17** — Não utilizar `console.log` para registrar os logs; trabalhar com a biblioteca padrão de logs do projeto.

## 2. Problemas de segurança

5. **Linha 17** — Está sendo logado o e-mail do cliente, violando a política de dados pessoais.

## 3. Bugs potenciais

6. **Linha 9** — Não foi realizada nenhuma validação de dados, o que poderá permitir que o `rating` informado seja negativo ou um valor não permitido, ou que o comentário seja enviado como campo nulo.
7. **Chamada ao Cosmos DB** — A manipulação do banco não apresenta nenhum `try/catch` para tratamento de possíveis erros na chamada externa.
8. **Instanciação do client** — A cada nova chamada da função é criada uma nova instância do cliente do banco; alterar a implementação para trabalhar com o padrão singleton.

---

## Resumo

| Categoria | Qtde. |
|---|---|
| Violação dos padrões em AGENTS.md | 4 |
| Problemas de segurança | 1 |
| Bugs potenciais | 3 |
| **Total** | **8** |
