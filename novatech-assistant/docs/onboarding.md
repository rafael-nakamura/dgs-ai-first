# Onboarding — NovaTech Assistant

Bem-vindo ao projeto. Este guia te coloca em dia em menos de 1 hora.

## 1. Leia primeiro

1. [AGENTS.md](../AGENTS.md) — regras do projeto para agentes e humanos
2. [README.md](../README.md) — visão geral da arquitetura
3. `docs/adr/` — decisões técnicas relevantes (comece pelos ADRs 0001–0004)

## 2. Configure o ambiente

```bash
# Pré-requisitos: Node.js 20, Azure CLI, Azure Functions Core Tools v4

git clone https://github.com/db1/novatech-assistant.git
cd novatech-assistant
npm install

# Copie e preencha as variáveis de ambiente
cp .env.example .env
```

Variáveis obrigatórias no `.env`:

| Variável | Onde encontrar | Permissão mínima |
|----------|---------------|-----------------|
| `AZURE_OPENAI_ENDPOINT` | Portal Azure → recurso OpenAI | — |
| `AZURE_OPENAI_API_KEY` | Portal Azure → recurso OpenAI → Keys | `Cognitive Services OpenAI User` |
| `AZURE_SEARCH_ENDPOINT` | Portal Azure → recurso AI Search | — |
| `AZURE_SEARCH_QUERY_KEY` | Portal Azure → AI Search → Keys → **Query key** | Somente leitura de índice (use para dev e MCP) |
| `AZURE_SEARCH_ADMIN_KEY` | Portal Azure → AI Search → Keys → **Admin key** | Escrita no índice (use apenas no pipeline de ingestão) |
| `GITHUB_TOKEN` | github.com → Settings → Developer settings → Fine-grained PAT | `contents:read`, `pull-requests:read`, escopo: repo `novatech-assistant` |
| `AZURE_DEVOPS_TOKEN` | dev.azure.com → User settings → PAT | WorkItems(rw), Code(r), Build(r) — sem Release |
| `CONFLUENCE_API_TOKEN` | Atlassian account → Security → API tokens | Conta de serviço; espaços POL, PROC, SLA apenas |
| `CONFLUENCE_MCP_URL` | Fornecido pelo administrador Atlassian | — |
| `CONFLUENCE_SITE_URL` | URL base do Confluence da organização | — |
| `AZURE_TENANT_ID` | Portal Azure → Azure Active Directory → Overview | — |
| `SHAREPOINT_APP_CLIENT_ID` | Portal Azure → App Registrations → novatech-assistant-bot | — |
| `SHAREPOINT_APP_CLIENT_SECRET` | Portal Azure → App Registrations → Certificates & secrets | `Sites.Read.All`, `Files.Read.All` |

## 3. Execute os testes

```bash
npm run test         # todos os testes
npm run test:coverage # com relatório de cobertura
```

## 4. Estrutura do projeto

```
specs/      → leia os requirements.md dos módulos em que vai atuar
skills/     → leia as skills antes de gerar código com o Copilot
src/        → código-fonte principal
```

## 5. Fluxo de trabalho

1. Crie uma branch `feature/<slug-da-task>`
2. Leia a spec do módulo em `specs/<módulo>/`
3. Use as skills em `skills/` ao codificar com o Copilot
4. Abra PR para `main` — requer 1 approval do Tech Lead
5. CI roda automaticamente; CD faz deploy para staging no merge

## Dúvidas

Fale com o Tech Lead ou consulte os runbooks em `docs/runbooks/`.
