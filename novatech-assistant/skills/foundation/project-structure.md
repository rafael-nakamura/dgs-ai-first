# Skill: Project Structure

**Nível:** Foundation
**Quando usar:** Antes de criar novos arquivos ou módulos no projeto

---

## Estrutura de referência

```
src/
├── functions/   → Azure Functions (HTTP triggers) — entrada da API
├── services/    → Lógica de negócio pura — sem dependência de framework
├── pipeline/    → Pipeline de ingestão de documentos
├── bot/         → Microsoft Teams Bot
├── web/         → React (painel web)
└── shared/      → tipos, config, logger, errors — importados por todos
```

## Regras prescritivas

- **Funções** apenas recebem request e delegam para **services** — sem lógica de negócio no handler
- **Services** são agnósticos ao transporte (testáveis sem Azure Functions)
- **Shared** não importa de nenhum outro módulo interno
- Novos endpoints → nova pasta em `src/functions/<nome>/` com `handler.ts` + `validator.ts`
- Novos serviços → arquivo em `src/services/<nome>.ts`

## DO

```
src/functions/query/
  handler.ts         → recebe HttpRequest, valida com Zod, chama QueryService
  validator.ts       → schema Zod do QueryRequest/QueryResponse
  response-builder.ts → monta HttpResponse

src/services/
  search.ts          → SearchService — busca chunks no AI Search
```

## DON'T

- Não chame o Azure SDK diretamente de `handler.ts` — isso vai para `services/`
- Não coloque tipos específicos de módulo em `src/shared/types.ts` — coloque junto do módulo
