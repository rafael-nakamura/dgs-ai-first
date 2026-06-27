# Mapeamento de MCP Servers — NovaTech Assistant

**Projeto:** NovaTech Assistant (`db1/novatech-assistant`)  
**Exercício:** Prática 2 — Exercício 2.1 (Desenvolvedor)  
**Referência:** Anexo C — Exemplo mínimo de configuração MCP  
**Data:** 2026-06-26

---

## Contexto

Antes de codificar, é necessário definir como os agentes de IA (Claude Code, GitHub Copilot) se conectam aos sistemas do projeto. O protocolo MCP (Model Context Protocol) padroniza essas conexões. Cada MCP server expõe:

- **Tools** — ações que o modelo pode executar (verbos: criar, buscar, atualizar).
- **Resources** — dados read-only que o modelo pode consultar.
- **Prompts** — templates reutilizáveis pré-definidos pelo server.

A configuração completa fica em `.mcp/mcp.json` na raiz do repositório (`novatech-assistant/.mcp/mcp.json`).

---

## Mapa de Servers

### 1. `github` — Repositório do Projeto

| Campo | Valor |
|---|---|
| Pacote | `@modelcontextprotocol/server-github@2025.4.8` (público, oficial MCP) |
| Tipo | `stdio` |
| Já existe como server público? | **Sim** — mantido pela Anthropic/MCP community |

**Tools expostas:**

| Tool | Descrição | Quem usa |
|---|---|---|
| `search_code` | Busca código no repositório por padrão | Dev, Tech Lead |
| `get_file_contents` | Lê arquivo do repositório (branch ou commit) | Dev, Tech Lead |
| `list_commits` | Lista histórico de commits | Dev, Tech Lead |
| `create_or_update_file` | Cria ou edita arquivo via commit | Dev |
| `create_pull_request` | Abre PR entre branches | Dev |
| `create_issue` / `list_issues` | Gerencia issues | Dev, QA |
| `add_pull_request_review_comment` | Comenta em diff de PR | Tech Lead |

**Resources expostos:** conteúdo do repositório `db1/novatech-assistant` (código, specs, skills, histórico de commits, PRs abertos).

**Permissões mínimas (least privilege):**  
GitHub PAT com escopo `repo` (leitura + escrita no repositório). **Não** incluir `admin:org`, `delete_repo` ou `workflow`. Para consulta read-only usar `public_repo` quando suficiente.

**Consumidores por papel:**

| Papel | Ferramenta | Uso |
|---|---|---|
| Desenvolvedor | Claude Code, Copilot | Leitura de código, abertura de PRs |
| Tech Lead | Claude Code | Revisão de PRs, leitura de specs |
| QA | Claude Cowork | Consulta de issues e histórico |

---

### 2. `filesystem` — Artefatos Locais do Projeto

| Campo | Valor |
|---|---|
| Pacote | `@modelcontextprotocol/server-filesystem@2026.1.14` (público, oficial MCP) |
| Tipo | `stdio` |
| Já existe como server público? | **Sim** — mantido pela Anthropic/MCP community |

**Tools expostas (modo `--read-only`):**

| Tool | Descrição | Quem usa |
|---|---|---|
| `read_file` | Lê conteúdo de arquivo local | Dev, Tech Lead, QA |
| `list_directory` | Lista arquivos em pasta | Dev, Tech Lead |
| `search_files` | Busca por padrão em arquivos locais | Dev |

**Resources expostos:** conteúdo local das pastas `./specs`, `./skills`, `./prompts`, `./tests`.  
⚠️ `./src` **não está incluído** — código-fonte é acessado via `github` MCP para manter trilha de auditoria.

**Permissões mínimas:** `--read-only` habilitado. Escrita bloqueada. Apenas as 4 pastas listadas (sem acesso a `./infra`, `./src`, ou raiz do projeto).

**Consumidores por papel:**

| Papel | Ferramenta | Uso |
|---|---|---|
| Desenvolvedor | Copilot, Claude Code | Leitura de specs e skills para geração de código |
| QA | Claude Cowork | Leitura de fixtures e planos de teste |
| Product Specialist | Claude Design | Leitura de requirements.md para mockups |

---

### 3. `azure-ai-search` — Base Vetorial de Documentos

| Campo | Valor |
|---|---|
| Pacote | `@azure/mcp@3.0.0-beta.21` (público, mantido pela Microsoft) |
| Tipo | `stdio` |
| Já existe como server público? | **Sim** — SDK oficial Microsoft Azure MCP |

**Tools expostas:**

| Tool | Descrição | Quem usa |
|---|---|---|
| `search` | Busca vetorial/híbrida no índice de documentos | Dev (pipeline de testes) |
| `get_document` | Recupera documento por ID do índice | Dev |
| `list_indexes` | Lista índices disponíveis no serviço | Dev, Tech Lead |

**Resources expostos:** índice de documentos da NovaTech (847 documentos válidos, chunks com metadado de vigência conforme ADR-0003).

**Permissões mínimas (least privilege):**  
Usar `AZURE_SEARCH_QUERY_KEY` (query key) — **nunca a admin key**. A query key permite busca mas não criação, modificação ou exclusão de índices. O pipeline de ingestão usa a admin key em contexto separado (não via MCP).

**Consumidores por papel:**

| Papel | Ferramenta | Uso |
|---|---|---|
| Desenvolvedor | Claude Code | Testar queries contra índice real em desenvolvimento |
| QA | Claude Cowork | Verificar cobertura de documentos para cenários de teste |

---

### 4. `azure-openai` — Modelo de Geração (GPT-4o)

| Campo | Valor |
|---|---|
| Pacote | `@modelcontextprotocol/server-openai` (público, compatível com Azure OpenAI) |
| Tipo | `stdio` |
| Já existe como server público? | **Sim** — server compatível com API OpenAI, configurável para Azure |

**Tools expostas:**

| Tool | Descrição | Quem usa |
|---|---|---|
| `create_completion` | Geração de texto com GPT-4o | Dev (testes de integração) |
| `create_embedding` | Geração de embeddings text-embedding-3-small | Dev (testes de pipeline) |

**Resources expostos:** modelos disponíveis no recurso Azure OpenAI (`novatech-openai.openai.azure.com`).

**Permissões mínimas:**  
API key com acesso restrito ao recurso `novatech-openai`. Aplicar quota de tokens no Azure para evitar runaway de custo. **Não** usar a mesma key do ambiente de produção — usar um deployment separado para desenvolvimento.

**Contexto:** O modelo selecionado é GPT-4o via Azure OpenAI (ADR-0001). O context budget definido na ADR-0002 (~4K tokens system prompt + ~8K chunks + pergunta) **não é enforçado pelo MCP server** — é responsabilidade do código em `src/services/prompt-builder.ts`.

**Consumidores por papel:**

| Papel | Ferramenta | Uso |
|---|---|---|
| Desenvolvedor | Claude Code | Testes de integração do pipeline RAG |
| Tech Lead | Claude Code | Avaliação de qualidade de respostas |

---

### 5. `azure-devops` — Boards e Tracking

| Campo | Valor |
|---|---|
| Pacote | `azure-devops-mcp@1.1.2` (público, community-maintained) |
| Tipo | `stdio` |
| Já existe como server público? | **Sim** — package npm community |

**Tools expostas:**

| Tool | Descrição | Quem usa |
|---|---|---|
| `create_work_item` | Cria task/bug/user story no board | Dev, QA |
| `update_work_item` | Atualiza estado, assignee, comentário | Dev, QA |
| `get_work_item` | Recupera detalhes de um item | Todos |
| `list_work_items` | Lista items por query WIQL | Dev, Tech Lead, DM |
| `create_sprint` | Cria nova sprint | Tech Lead |

**Resources expostos:** board do projeto `novatech-assistant` em `dev.azure.com/db1`.

**Permissões mínimas:**  
PAT com escopos: `Work Items (Read & Write)`. **Não** incluir `Build`, `Release`, `Code`, ou `Project and Team (Admin)`.

**Consumidores por papel:**

| Papel | Ferramenta | Uso |
|---|---|---|
| Desenvolvedor | Claude Code | Criar tasks derivadas de specs, atualizar status |
| QA | Claude Cowork | Registrar bugs, criar test items |
| Delivery Manager | Claude Cowork | Consultar status do board |
| Tech Lead | Claude Code | Acompanhar progresso de implementação |

---

### 6. `confluence` — Documentação de Negócio da NovaTech

| Campo | Valor |
|---|---|
| Endpoint | SSE remoto gerenciado pela Atlassian (`${CONFLUENCE_MCP_URL}`) |
| Tipo | `sse` (Server-Sent Events — server remoto, não local via npx) |
| Já existe como server público? | **Sim** — MCP server gerenciado pelo Atlassian Cloud |

**Tools expostas:**

| Tool | Descrição | Quem usa |
|---|---|---|
| `get_page` | Recupera conteúdo de uma página Confluence | Dev, PS |
| `search_content` | Busca por texto em todo o espaço | Dev, PS, QA |

**Resources expostos (read-only):** documentação de negócio da NovaTech — políticas de frete, SLAs, tabelas de multiplicadores, política de devoluções.  
⚠️ **Importante:** o Confluence pode conter dados de clientes. O conteúdo recuperado é enviado como contexto ao modelo LLM — revisar política de privacidade antes de usar em ambiente cloud.

**Permissões mínimas:**  
API Token com acesso restrito ao espaço `NOVATECH-ASSIST` (base documental do assistente). **Não** conceder acesso a espaços de RH, Financeiro ou projetos internos da DB1. O Confluence é **read-only** neste projeto — nunca escrever de volta via MCP.

**Consumidores por papel:**

| Papel | Ferramenta | Uso |
|---|---|---|
| Desenvolvedor | Claude Code | Consultar documentação para implementação |
| Product Specialist | Claude | Consultar para escrever specs e guardrails |
| QA | Claude Cowork | Consultar para criar dados de teste realistas |

---

### 7. `sharepoint` — Arquivos Complementares (Microsoft 365)

| Campo | Valor |
|---|---|
| Pacote | `mcp-server-msgraph` (público, community-maintained via Microsoft Graph) |
| Tipo | `stdio` |
| Já existe como server público? | **Sim** — acessa Microsoft Graph API |

**Tools expostas:**

| Tool | Descrição | Quem usa |
|---|---|---|
| `get_file` | Recupera arquivo do SharePoint | Dev |
| `search_files` | Busca arquivos por nome/conteúdo | Dev |
| `list_sites` | Lista sites disponíveis (restrito ao site configurado) | Dev |

**Resources expostos:** site `AssistenteAtendimento` no SharePoint da NovaTech (documentos não indexados no Confluence).

**Permissões mínimas:**  
Escopo `Sites.Selected` (não `Sites.Read.All`). O app registration no Azure AD deve ter permissão concedida explicitamente apenas ao site `AssistenteAtendimento`. Ver análise de risco completa em `analise-riscos-seguranca-mcp.md` — Risco 3.

**Consumidores por papel:**

| Papel | Ferramenta | Uso |
|---|---|---|
| Desenvolvedor | Claude Code | Acesso a documentos complementares não no Confluence |

---

## Resumo: Matriz de Servers × Papéis

| Server | Dev | Tech Lead | QA | Product Specialist | Delivery Manager |
|---|:---:|:---:|:---:|:---:|:---:|
| `github` | ✅ | ✅ | ✅ | — | — |
| `filesystem` | ✅ | ✅ | ✅ | ✅ | — |
| `azure-ai-search` | ✅ | ✅ | ✅ | — | — |
| `azure-openai` | ✅ | ✅ | — | — | — |
| `azure-devops` | ✅ | ✅ | ✅ | — | ✅ |
| `confluence` | ✅ | — | ✅ | ✅ | — |
| `sharepoint` | ✅ | — | — | — | — |

---

## Servers que precisariam ser construídos

Todos os 7 servers mapeados utilizam implementações públicas existentes. Nenhum server customizado é necessário para esta fase.

**Justificativa:** O projeto NovaTech Assistant opera sobre serviços padrão (GitHub, Azure, Atlassian) que já possuem MCP servers oficiais ou community-maintained bem estabelecidos. Construir servidores customizados introduziria custo de manutenção sem ganho funcional neste momento.

**Exceção futura a considerar:** se o projeto precisar expor a API do próprio assistente como resource (ex: buscar respostas já geradas para QA), seria necessário um MCP server customizado sobre o endpoint `/api/query`. Essa decisão deve ser registrada como ADR quando relevante.

---

## Referências

- [Anexo C — Exemplo mínimo de configuração MCP](../../Documentos/../../../Documentos/anexo-c-estrutura-repositorio.md)
- [Arquivo de configuração gerado](./mcp.json) — `.mcp/mcp.json` no repositório
- [Análise de riscos de segurança](./analise-riscos-seguranca-mcp.md)
- ADR-0001 — Escolha Azure OpenAI (contexto: modelo GPT-4o)
- ADR-0002 — Estratégia de contexto (context budget por query)
- ADR-0003 — Documentos contraditórios (metadado de vigência)
