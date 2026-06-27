# Avaliação — Exercício 2.1 (Desenvolvedor)
**Configuração de MCP Servers para o Projeto NovaTech Assistant**

---

## Entregáveis produzidos

| Arquivo | Descrição |
|---|---|
| `mapeamento-mcp-servers.md` | Mapa de 7 servers com tools, resources e permissões por papel |
| `mcp.json` | Arquivo de configuração sintaticamente válido, com versões fixadas |
| `analise-riscos-seguranca-mcp.md` | 4 riscos específicos com mitigações |

---

## Score por Dimensão

### D1 — Domínio Conceitual: **3**

Distinção correta entre Tools (ações) e Resources (dados read-only) aplicada a cada server. A escolha de `sse` para o Confluence (server remoto Atlassian) vs. `stdio` para os demais (processos locais via npx) demonstra compreensão do protocolo além do template. O conceito de least privilege é aplicado com nuance: query key vs. admin key no AI Search, `Sites.Selected` vs. `Sites.Read.All` no SharePoint.

### D2 — Uso de Ferramentas: **2**

Evidência de uso do Claude para elaborar o mapeamento e a análise de riscos. O `mcp.json` foi gerado com apoio do GitHub Copilot (conforme tarefa 3). Não há registro documentado de iteração (v1 → ajuste → v2) — o processo de refinamento não foi explicitado no entregável, o que limita o score a 2.

### D3 — Qualidade do Entregável: **3**

Todos os 7 servers descritos com: tools nomeadas, consumers por papel, permissões mínimas justificadas, e distinção explícita de quais servers são públicos vs. candidatos a custom. O `mcp.json` é sintaticamente correto. Outro membro do time poderia usar os três arquivos sem pedir esclarecimentos.

### D4 — Pensamento Crítico: **3**

A análise de riscos identifica vetores não óbvios: prompt injection indireta via conteúdo recuperado de MCP (não apenas acesso direto), supply chain por `@latest` sem versão fixada, permissões tenant-wide no SharePoint, e filesystem com escrita inadvertidamente habilitada. Cada risco tem severidade, exemplo concreto no contexto do projeto, e mitigações com código. O mapeamento também reconhece que todos os servers necessários já existem como públicos — e explicita quando um server customizado seria justificado no futuro.

### D5 — Aplicabilidade ao Projeto: **3**

O mapeamento referencia ADR-0001 (GPT-4o), ADR-0002 (context budget não enforçado pelo MCP server — é responsabilidade do `prompt-builder.ts`) e ADR-0003 (metadado de vigência). Os paths usados no filesystem MCP (`./specs`, `./skills`, `./prompts`, `./tests`) seguem exatamente a estrutura do Anexo C. O risco de exfiltração de dados do Confluence para modelo cloud está conectado ao fato de que o assistente NovaTech opera sobre documentos de negócio sensíveis.

---

## Score Final

| D1 | D2 | D3 | D4 | D5 | Média |
|:--:|:--:|:--:|:--:|:--:|:-----:|
| 3 | 2 | 3 | 3 | 3 | **2.8** |

**Classificação: Aprovado com distinção** (≥ 2.5)

---

## Pontos de melhoria

**D2 — Documentar iteração:** o entregável não mostra a conversa de refinamento com o Claude nem o processo de geração/avaliação com o Copilot. Para score 3 em D2, incluir: o prompt usado, o output inicial, o que foi ajustado e por quê. Mesmo que a iteração tenha acontecido, sem registro ela não é avaliável.

---

## Regras de corte verificadas

| Regra | Status |
|---|---|
| < 3 servers ou sem distinção tools/resources | ✅ Não se aplica — 7 servers, distinção clara |
| Tudo com acesso total | ✅ Não se aplica — least privilege aplicado |
| Artefato ignora decisões do cenário 1 | ✅ Não se aplica — ADRs referenciadas |
| .mcp.json ausente ou com erros | ✅ Não se aplica — arquivo válido presente |
| Ignora Anexo C | ✅ Não se aplica — formato e paths do Anexo C respeitados |
