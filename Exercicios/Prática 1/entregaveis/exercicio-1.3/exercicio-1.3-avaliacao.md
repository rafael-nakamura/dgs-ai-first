# Avaliação — Exercício 1.3 (Desenvolvedor)

**Programa:** Trilha de Certificação AI First — DGS / DB1 Global Software
**Exercício:** 1.3 — Construção de pipeline de RAG com ferramentas open-source
**Data de avaliação:** 05/06/2026
**Avaliador:** Claude Sonnet 4.6

---

## Scores por Dimensão

| Dimensão | Score |
|----------|-------|
| D1 — Domínio Conceitual | 3 |
| D2 — Uso de Ferramentas | 2 |
| D3 — Qualidade do Entregável | 3 |
| D4 — Pensamento Crítico | 3 |
| D5 — Aplicabilidade ao Projeto | 3 |
| **Média** | **2.8** |

## Classificação: Aprovado com distinção

---

## D1 — Domínio Conceitual: 3/3

O entregável demonstra compreensão profunda e específica ao domínio:
- Justifica o modelo all-MiniLM-L6-v2 (dim 384, distância cosseno) e entende suas limitações para conteúdo numérico ("embeddings mais planos")
- Explica com precisão por que o PROC-042-v1/v2 cria contaminação semântica (vocabulário quase idêntico, apenas valores numéricos diferem)
- Propõe soluções avançadas e corretas: hybrid retrieval BM25 + embedding, cross-encoder reranker (ms-marco-MiniLM), RRF, query expansion
- Metadados projetados com intenção: `document_type`, `version`, `has_table` — usados explicitamente no diagnóstico
- Identifica o fenômeno "embeddings mais fracos para tabelas" como causa raiz do Problema 4

---

## D2 — Uso de Ferramentas: 2/3 ⚠️

**Regra de corte aplicada:** Evidência de uso de ferramenta ausente quando exigida → D2 ≤ 2

Claude: fortemente evidenciado — system prompt com regras de prioridade de versão, verificação de exceções, formato de resposta; 5 respostas reais documentadas com análise crítica; iteração visível no system prompt (versão com guardrails específicos).

**GitHub Copilot: completamente ausente.** Os três arquivos Python (ingest.py, search.py, prompt_builder.py) não contêm nenhum prompt, completion ou menção ao Copilot. O README.md também não registra evidência. O exercício exige Copilot para 1.3 — ausência da evidência capa o D2 em 2.

---

## D3 — Qualidade do Entregável: 3/3

Pipeline funcional e acionável:
- `ingest.py`: pipeline completo (leitura → chunking → embedding → ChromaDB) com batch insert, reingestão limpa
- `search.py`: busca semântica por cosseno, metadados retornados, CLI com `--n`
- `prompt_builder.py`: monta prompt completo (system + chunks + pergunta) pronto para uso
- Chunking justificado: split semântico por `##`/`###`, 600 tokens, `split_preserving_tables()` preserva tabelas como unidade atômica, metadado `has_table`
- 5 testes executados com comandos reais, scores reais, comparação ao Anexo B
- 3/5 chunk correto no top-5 (T2 em #3, T4 em #1, T5 em #2) — threshold de 3/5 atingido
- 4 problemas reais, todos derivados dos testes, com correções propostas graduadas por complexidade
- Outro membro do time rodaria o pipeline sem pedir esclarecimentos

---

## D4 — Pensamento Crítico: 3/3

Análise profunda e independente:
- T1: identificou que a seção 3.1 — o chunk que responde diretamente — não apareceu (contrariando a análise prévia), e diagnosticou a causa: vocabulário conciso sem repetir "mercadorias normais"
- T3: idem para a tabela SLA-2024 seção 2 — embeddings fracos para conteúdo tabular numérico
- T2: falso positivo do FAQ Item 22 (seguro de carga) em #1 diagnosticado como similaridade semântica espúria no espaço de "carga" + logística
- T5: inversão v1/#1 vs v2/#2 (oposto de T4) analisada com precisão — diferença de 0.030 no score
- Problema 4 descoberto na execução real, não previsto na análise prévia — evidência de execução genuína
- **Armadilha obrigatória (cargas perigosas):** verificou que a resposta do Claude foi correta ("NÃO elegíveis"), identificou que o system prompt mitigou o falso positivo em #1, checklist 5/5 ✅

---

## D5 — Aplicabilidade ao Projeto: 3/3

Profundamente conectado ao NovaTech:
- Todos os 5 documentos referenciados por nome exato
- Seções específicas: POL-001 3.1/3.2/3.3/3.5, SLA-2024 seção 2, PROC-042 2.1 e 3
- Valores específicos: 7 dias úteis, multiplicadores 1.8/1.6 Norte, SLA Gold 2h/24h
- Elementos NovaTech: ramal 4500, Gestão de Riscos, classes ANTT 1-6, portal.novatech.com.br, Azure DevOps
- Metadados calibrados aos documentos NovaTech (não genéricos)

---

## Ponto de atenção

A única lacuna é a ausência completa de evidência de uso do GitHub Copilot. O exercício exige explicitamente "prompts/completions do Copilot na geração do código". Se o Copilot foi utilizado, a evidência (screenshots, comentários de contexto, ou sessão documentada) deve ser adicionada ao entregável para que o D2 possa ser reavaliado para 3, elevando o score médio para 3.0.
