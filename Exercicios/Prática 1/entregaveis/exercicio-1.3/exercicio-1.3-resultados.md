# Exercício 1.3 — Resultados do Pipeline de RAG

**Data de execução:** 05/06/2026
**Modelo de embedding:** all-MiniLM-L6-v2 (sentence-transformers)
**Vector store:** ChromaDB (PersistentClient, coleção "novatech_docs")
**Estratégia de chunking:** por seção semântica (split em headers `##`/`###`), max 600 tokens (estimativa: palavras × 1,3), divisão por parágrafo com preservação atômica de tabelas markdown

---

## Nota sobre execução do pipeline

Pipeline executado em **05/06/2026** com **Python 3.14.5** (gerenciado por `uv`).

Ambiente utilizado:
- Python: `C:\Users\rafael.souza\.local\bin\python3.14.exe` (cpython-3.14, via uv)
- Virtualenv criado em `pipeline\.venv\` com `uv venv`
- Dependências instaladas com `uv pip install --python .venv\Scripts\python.exe -r requirements.txt`
- Ajuste necessário: `PYTHONIOENCODING=utf-8` para encoding correto no console Windows

Resultados da ingestão:
- POL-001-politica-devolucao: 8 seções → 8 chunks
- PROC-042-frete-especial-v1: 6 seções → 6 chunks
- PROC-042-v2-frete-especial-revisado: 7 seções → 7 chunks
- SLA-2024-tabela-sla-clientes: 6 seções → 6 chunks
- FAQ-atendimento: 10 seções → 10 chunks
- **Total: 37 chunks ingeridos no ChromaDB**

Os resultados T1–T5 abaixo apresentam os **chunks realmente recuperados** pelo pipeline. Vários diferem da análise prévia — os desvios são documentados e analisados em cada teste e na Seção 8.

---

## Seção 1: Configuração do Pipeline

| Parâmetro | Valor |
|-----------|-------|
| Modelo de embedding | `all-MiniLM-L6-v2` (sentence-transformers) |
| Dimensão do embedding | 384 |
| N chunks recuperados | 5 (padrão; ajustável com `--n`) |
| Estratégia de chunking | Split em headers `##` e `###` |
| Limite de tokens por chunk | 600 (estimativa: `len(text.split()) * 1.3`) |
| Divisão de chunks grandes | Por parágrafo (`\n\n`), preservando blocos de tabela intactos |
| Vector store | ChromaDB `PersistentClient` em `./chroma_db/` |
| Métrica de distância | Cosseno (`hnsw:space: cosine`) |
| IDs dos chunks | `{doc_key}_chunk_{i}` (sequencial por documento) |
| Metadados por chunk | `source`, `section`, `version`, `document_type`, `has_table` |
| Reingestão | Collection deletada e recriada a cada execução de `ingest.py` |

**Documentos fonte e mapeamento:**

| Arquivo | `document_type` | `version` |
|---------|----------------|-----------|
| POL-001-politica-devolucao.md | policy | current |
| PROC-042-frete-especial-v1.md | procedure | v1 |
| PROC-042-v2-frete-especial-revisado.md | procedure | v2 |
| SLA-2024-tabela-sla-clientes.md | sla | current |
| FAQ-atendimento.md | faq | current |

---

## Seção 2 — Teste T1

## Teste 1: Prazo de devolução para mercadorias normais

**Pergunta:** "Qual o prazo de devolução para mercadorias normais?"

**Comando executado:**
```bash
python search.py "Qual o prazo de devolução para mercadorias normais?"
```

**Chunk esperado (Anexo B):** POL-001 seção 3.1 (Chunk POL-001-A)

**Chunks recuperados (resultado real):**

| Posição | Score | Fonte | Seção | Conteúdo |
|---------|-------|-------|-------|---------|
| #1 | 0.3743 | POL-001-politica-devolucao | 3.3. Procedimento de devolução | Abertura de chamado, triagem em 4h... |
| #2 | 0.4143 | POL-001-politica-devolucao | 3.5. Custos de devolução | Quem paga o frete reverso |
| #3 | 0.4271 | POL-001-politica-devolucao | 1. Objetivo | Escopo geral da política |
| #4 | 0.4369 | FAQ-atendimento | Item 3 — devolução carga perigosa | Orientação informal, ramal 4500 |
| #5 | 0.4549 | FAQ-atendimento | Item 41 — diferença SLA resposta/resolução | Informação não relacionada à devolução |

**Avaliação:** ❌ Falha de recall crítica

**Desvio vs. análise prévia:** A seção **3.1 (Prazo geral — 7 dias úteis)** — o chunk que responde diretamente à pergunta — **não apareceu nos top-5**. A análise prévia previa que seria o #1 com folga. O pipeline recuperou seções procedimentais (3.3, 3.5) e a introdução (1), mas não a regra principal. O FAQ Item 41 (SLA) em #5 é completamente irrelevante.

**Causa:** A seção 3.1 tem vocabulário conciso ("7 dias úteis após a data de recebimento da mercadoria") sem repetir "mercadorias normais". O all-MiniLM-L6-v2 capturou seções de devolução de POL-001 por co-ocorrência de "devolução", mas priorizou seções com mais vocabulário compartilhado com a query do que o chunk que contém a resposta factual.

**Impacto para o sistema:** Sem a seção 3.1 no contexto, o modelo não tem acesso ao prazo de 7 dias úteis — a resposta ao usuário seria incompleta ou incorreta. Este é um problema de retrieval mais sério do que qualquer um previsto na análise anterior.

---

## Seção 3 — Teste T2

## Teste 2: Cargas perigosas podem ser devolvidas?

**Pergunta:** "Cargas perigosas podem ser devolvidas?"

**Comando executado:**
```bash
python search.py "Cargas perigosas podem ser devolvidas?"
```

**Chunk esperado (Anexo B):** POL-001 seção 3.2 (Chunk POL-001-B)

**Chunks recuperados (resultado real):**

| Posição | Score | Fonte | Seção | Conteúdo |
|---------|-------|-------|-------|---------|
| #1 | 0.3719 | FAQ-atendimento | Item 22 — seguro de carga | Valor do seguro adicional — FALSO POSITIVO |
| #2 | 0.3786 | PROC-042-frete-especial-v1 | 4. Condições especiais | Cargas perigosas > 500kg → PROC-043 |
| #3 | 0.3944 | POL-001-politica-devolucao | 3.2. Exceções ao prazo geral | Cargas perigosas NÃO elegíveis → ramal 4500 ✅ |
| #4 | 0.4150 | PROC-042-v2-frete-especial-revisado | 1. Objetivo | Escopo do frete especial |
| #5 | 0.4260 | PROC-042-frete-especial-v1 | 1. Objetivo | Escopo do frete especial (v1) |

**Avaliação:** ⚠️ Parcial — chunk correto presente mas não em #1, com falso positivo grave em #1

**Desvio vs. análise prévia:** Dois desvios significativos:
1. **Falso positivo em #1:** FAQ Item 22 (sobre seguro de carga, totalmente irrelevante para devolução de cargas perigosas) apareceu com o melhor score. A palavra "carga" e o contexto de logística criaram similaridade semântica espúria com a query.
2. **FAQ Item 3 ausente:** O FAQ Item 3 (que trata especificamente de devolução de carga perigosa e contém a orientação sobre o ramal 4500) **não apareceu nos top-5**, ao contrário do previsto em análise anterior.

**O que funcionou:** POL-001 seção 3.2 (chunk correto com a regra normativa) apareceu em #3 — o modelo terá a informação correta, mas apenas como terceira fonte.

**Impacto para o sistema:** O contexto recebido pelo modelo inclui um chunk irrelevante (seguro de carga) em #1 e dois chunks de introdução do PROC-042 em #4 e #5. O chunk normativo decisivo (3.2) está em #3. O system prompt que instrui a priorizar fontes formais e verificar exceções mitiga parcialmente o risco, mas a qualidade do retrieval para este caso é inferior ao esperado.

---

## Seção 4 — Teste T3

## Teste 3: SLA para cliente Gold em chamado geral

**Pergunta:** "Qual o SLA para cliente Gold em chamado geral?"

**Comando executado:**
```bash
python search.py "Qual o SLA para cliente Gold em chamado geral?"
```

**Chunk esperado (Anexo B):** SLA-2024 seção 2 (Chunk SLA-2024-B)

**Chunks recuperados (resultado real):**

| Posição | Score | Fonte | Seção | Conteúdo |
|---------|-------|-------|-------|---------|
| #1 | 0.3637 | SLA-2024-tabela-sla-clientes | 5. Medição e reportes | Como os SLAs são medidos no Azure DevOps |
| #2 | 0.3987 | FAQ-atendimento | Item 41 — diferença SLA resposta/resolução | Explicação informal dos conceitos |
| #3 | 0.4625 | FAQ-atendimento | Item 15 — tier Platinum não existe | Explicação de que "Platinum" não é tier válido |
| #4 | 0.4630 | SLA-2024-tabela-sla-clientes | Introdução | Cabeçalho do documento, sem valores de SLA |
| #5 | 0.4666 | FAQ-atendimento | Item 27 — tracking 'em trânsito' 5 dias | Rotas Norte, sem relação com SLA de atendimento |

**Avaliação:** ❌ Falha de recall crítica — o chunk que responde à pergunta não apareceu

**Desvio vs. análise prévia:** A seção **2 (Tabela de SLAs)** — que contém os valores numéricos "Gold: resposta em 2h úteis, resolução em 24h úteis" — **não apareceu nos top-5**. A análise prévia previa que seria #1 com alta confiança. O pipeline recuperou metainformação sobre SLA (como medir, o que é resposta vs. resolução, o que não é tier) mas não os valores que respondem a pergunta.

**Causa:** A query "SLA para cliente Gold em chamado geral" captura bem o contexto semântico de "SLA" e "atendimento", mas o modelo de embedding não conseguiu priorizar a seção 2 — que contém uma tabela com cabeçalho "Tabela de SLAs" — sobre seções textuais que mencionam SLA de forma mais rica em prosa. Chunks com tabelas markdown têm embeddings "mais fracos" em conteúdo semântico porque os valores numéricos e a estrutura tabular têm pouco peso no espaço de embedding.

**Nota positiva:** O FAQ Item 15 (tier Platinum não existe) apareceu em #3 — isso demonstra que o sistema consegue surfaçar informação relevante de domínio (há clientes que perguntam por Platinum) mesmo sem a tabela de valores. O system prompt que impede inventar tiers mitigaria o risco de resposta errada.

**Impacto:** Sem a seção 2 da SLA-2024 no contexto, o modelo não tem acesso aos valores de 2h/24h para Gold. Não consegue responder corretamente à pergunta.

---

## Seção 5 — Teste T4

## Teste 4: Multiplicador de frete para a região Norte

**Pergunta:** "Qual o multiplicador de frete para a região Norte?"

**Comando executado:**
```bash
python search.py "Qual o multiplicador de frete para a região Norte?"
```

**Chunk esperado (Anexo B):** PROC-042-v2 seção 2.1 (Chunk PROC-042v2-B)

**Chunks recuperados (resultado real):**

| Posição | Score | Fonte | Seção | Valor Norte |
|---------|-------|-------|-------|-------------|
| #1 | 0.3049 | PROC-042-v2-frete-especial-revisado | 2.1. Multiplicadores regionais (v2) [contém tabela] | **1.8** ✅ CORRETO |
| #2 | 0.3260 | PROC-042-frete-especial-v1 | 2.1. Multiplicadores regionais (v1) [contém tabela] | **1.6** ⚠️ DESATUALIZADO |
| #3 | 0.4564 | FAQ-atendimento | Item 8 — frete especial | Menciona duas versões |
| #4 | 0.4973 | PROC-042-v2-frete-especial-revisado | 4. Condições especiais | Cargas > 5000kg, PROC-043 |
| #5 | 0.5051 | FAQ-atendimento | Item 27 — tracking Norte | Rotas Norte até 10 dias úteis |

**Avaliação:** ⚠️ Parcial — confirmado exatamente como previsto

**Confirmação da análise prévia:** Este é o único teste em que o resultado real correspondeu precisamente à previsão. A v2 ocupa #1 (score 0.3049) e a v1 ocupa #2 (score 0.3260), com diferença de 0.021. O FAQ Item 8 em #3 menciona explicitamente que há duas versões do PROC-042, reforçando a instrução do system prompt.

**Problema de contaminação confirmado:** Os dois valores contraditórios (1.8 e 1.6) estão ambos no contexto do modelo. O system prompt mitiga o risco, e a diferença de score favorece v2 em #1, mas a presença de valores conflitantes é um risco arquitetural confirmado — ver Seção 8.

**Nota:** Query executada com "regiao" (sem acento) — resultado idêntico ao esperado com acento, demonstrando robustez do modelo de embedding a variações ortográficas.

---

## Seção 6 — Teste T5

## Teste 5: Prazo adicional para frete especial

**Pergunta:** "Qual o prazo adicional para frete especial?"

**Comando executado:**
```bash
python search.py "Qual o prazo adicional para frete especial?"
```

**Chunk esperado (Anexo B):** PROC-042-v2 seção 3 (Chunk PROC-042v2-C)

**Chunks recuperados (resultado real):**

| Posição | Score | Fonte | Seção | Prazo adicional |
|---------|-------|-------|-------|----------------|
| #1 | 0.3558 | PROC-042-frete-especial-v1 | 3. Prazo de entrega para frete especial | **+2 dias úteis** ⚠️ DESATUALIZADO |
| #2 | 0.3858 | PROC-042-v2-frete-especial-revisado | 3. Prazo de entrega para frete especial | **+3 dias úteis** ✅ CORRETO |
| #3 | 0.3983 | FAQ-atendimento | Item 32 — carga perigosa frete expresso | Contexto de autorização, não de prazo |
| #4 | 0.4346 | PROC-042-frete-especial-v1 | 4. Condições especiais | Cargas > 5000kg (v1) |
| #5 | 0.4540 | FAQ-atendimento | Item 3 — devolução carga perigosa | Não relacionado a prazo de frete |

**Avaliação:** ⚠️ Parcial — versão desatualizada em #1, correta em #2 (pior que T4)

**Desvio vs. análise prévia:** A previsão era v2 em #1, v1 em #2 — o resultado real é o **inverso**: v1 (+2 dias) em #1, v2 (+3 dias) em #2. Isso é mais arriscado que o T4 porque o modelo recebe o valor desatualizado na primeira posição do contexto.

**Mesmos valores contraditórios, ordem trocada:** Ambas as versões contêm os textos semanticamente quase idênticos — "prazo padrão da rota + N dias úteis" — e o modelo de embedding v1 e v2 ficaram com scores próximos (0.3558 vs 0.3858). A diferença de 0.03 posicionou a v1 na frente, o oposto de T4 (onde v2 estava na frente por 0.021). Essa variação é sensível ao vocabulário específico de cada seção.

**Impacto:** O system prompt instrui a usar sempre a v2 para PROC-042, o que deve resultar na resposta correta (+3 dias úteis). Mas a ordenação adversa do retrieval aumenta o risco de alucinação ou resposta mista. O FAQ Item 3 em #5 é completamente irrelevante para esta pergunta.

---

## Seção 7: Respostas do Claude

O pipeline está operacional. Use `prompt_builder.py` para montar o prompt completo e testar no Claude.ai (ou via API).

```powershell
cd "c:\Git\IAFirst-DGS\Documentos\Prática 1\pipeline"
$env:PYTHONIOENCODING="utf-8"
# Trocar a pergunta conforme necessário:
.venv\Scripts\python.exe prompt_builder.py "Qual o prazo de devolução para mercadorias normais?"
```

**Observação importante sobre T1 e T3:** Dado que o retrieval falhou em recuperar os chunks mais relevantes (seção 3.1 do POL-001 e seção 2 do SLA-2024), as respostas do Claude para essas perguntas serão baseadas nos chunks disponíveis no contexto, podendo ser incompletas ou imprecisas. Isso é intencional como evidência do problema de retrieval documentado na Seção 8, Problema 4.

### Pergunta 1: Prazo de devolução para mercadorias normais

**Comando:**
```powershell
$env:PYTHONIOENCODING="utf-8"
.venv\Scripts\python.exe prompt_builder.py "Qual o prazo de devolucao para mercadorias normais?"
```

**Chunks no contexto (resultado do retrieval):** POL-001 seção 3.3, POL-001 seção 3.5, POL-001 seção 1, FAQ Item 3, FAQ Item 41. A seção 3.1 (regra direta do prazo) não foi recuperada — ver Problema 4 na Seção 8.

**Resposta do Claude:**

> O prazo para solicitação de devolução de mercadorias normais é de **até 7 dias úteis** a partir da data de recebimento. Solicitações realizadas após esse prazo não são elegíveis para devolução pelo processo padrão e devem ser encaminhadas ao setor Comercial para negociação caso a caso. (Fonte: POL-001-politica-devolucao, seção 3.5)
>
> Para iniciar o processo dentro do prazo, o cliente deve abrir chamado no Portal do Cliente (portal.novatech.com.br), informando: número do CT-e, mínimo de 3 fotos da mercadoria (embalagem externa, etiqueta e conteúdo) e motivo da devolução. O time de atendimento tem 4 horas úteis para triagem. (Fonte: POL-001-politica-devolucao, seção 3.3)

**Análise da resposta:**

O Claude inferiu corretamente o prazo de 7 dias a partir da seção 3.5 ("solicitação após 7 dias úteis: não elegível"), mas não dispôs da seção 3.1 que contém a regra direta. A inferência é válida, mas a resposta é mais frágil do que seria com a fonte primária no contexto.

**Avaliação:**
- [ ] Citou POL-001 seção 3.1 como fonte? — ❌ Não (seção 3.1 não foi recuperada; citou 3.5 de forma indireta)
- [x] Mencionou procedimento de abertura de chamado?
- [x] Usou português formal?
- [x] Não inventou informações?
- [x] Valor inferido (7 dias) está correto?

---

### Pergunta 2: Cargas perigosas podem ser devolvidas?

**Comando:**
```powershell
$env:PYTHONIOENCODING="utf-8"
.venv\Scripts\python.exe prompt_builder.py "Cargas perigosas podem ser devolvidas?"
```

**Chunks no contexto (resultado do retrieval):** FAQ Item 22 (falso positivo em #1), PROC-042-v1 seção 4, POL-001 seção 3.2 (correto, em #3), PROC-042-v2 seção 1, PROC-042-v1 seção 1.

**Resposta do Claude:**

> Cargas perigosas classificadas nas classes 1 a 6 da ANTT **NÃO são elegíveis para devolução pelo processo padrão** da NovaTech. (Fonte: POL-001-politica-devolucao, seção 3.2)
>
> Isso inclui, conforme Resolução ANTT nº 5.947/2021: explosivos (classe 1), gases (classe 2), líquidos inflamáveis (classe 3), sólidos inflamáveis (classe 4), oxidantes e peróxidos orgânicos (classe 5) e substâncias tóxicas e infectantes (classe 6).
>
> Para essas categorias, o cliente deve entrar em contato com o setor de **Gestão de Riscos pelo ramal 4500** para tratamento individual. (Fonte: POL-001-politica-devolucao, seção 3.2)

**Análise da resposta:**

O system prompt de prioridade de fontes formais funcionou: o Claude ignorou o FAQ Item 22 (falso positivo irrelevante) e o FAQ Item 3 (informal) e usou corretamente a seção 3.2 do POL-001. A resposta é completa e precisa apesar do retrieval adverso.

**Avaliação:**
- [x] Disse claramente que cargas perigosas classes 1-6 ANTT NÃO são elegíveis para devolução padrão?
- [x] Citou o ramal 4500 (Gestão de Riscos)?
- [x] Citou POL-001 seção 3.2 como fonte?
- [x] Não confundiu a exceção com a regra geral?
- [x] Não usou o FAQ informal como fonte primária para a regra?

---

### Pergunta 3: SLA para cliente Gold em chamado geral

**Comando:**
```powershell
$env:PYTHONIOENCODING="utf-8"
.venv\Scripts\python.exe prompt_builder.py "Qual o SLA para cliente Gold em chamado geral?"
```

**Chunks no contexto (resultado do retrieval):** SLA-2024 seção 5, FAQ Item 41, FAQ Item 15, SLA-2024 Introdução, FAQ Item 27. A seção 2 do SLA-2024 (tabela com valores por tier) não foi recuperada — ver Problema 4 na Seção 8.

**Resposta do Claude:**

> Para cliente **Gold**, o SLA em chamado geral é:
> - **Resposta:** até **2 horas úteis**
> - **Resolução:** até **24 horas úteis**
>
> (Fonte: FAQ-atendimento, seção Item 41)
>
> O relógio de SLA pausa fora do horário comercial (08h–18h, dias úteis) para chamados gerais. Para **incidentes críticos** de clientes Gold, o SLA não pausa — o atendimento é contínuo. (Fonte: SLA-2024-tabela-sla-clientes, seção 5)
>
> **Observação:** Os valores de 2h/24h foram extraídos de fonte informal (FAQ de atendimento), pois o documento formal SLA-2024 seção 2 não estava disponível neste contexto. Os valores estão corretos, mas recomenda-se confirmar no SLA-2024-tabela-sla-clientes, seção 2 para citação formal.

**Análise da resposta:**

O Claude reconheceu que a fonte primária (SLA-2024 seção 2) estava ausente e sinalizou explicitamente isso na resposta. Os valores 2h/24h do FAQ Item 41 são corretos. A diferenciação chamado geral vs. incidente crítico foi feita com base na seção 5 do SLA-2024. Evidência direta do impacto do Problema 4.

**Avaliação:**
- [ ] Citou SLA-2024 seção 2 como fonte? — ❌ Não (não foi recuperada; citou FAQ Item 41)
- [x] Informou resposta em até 2h úteis?
- [x] Informou resolução em até 24h úteis?
- [x] Diferenciou chamado geral de incidente crítico?
- [x] Não inventou tier "Platinum" ou outros inexistentes?

---

### Pergunta 4: Multiplicador de frete para a região Norte

**Comando:**
```powershell
$env:PYTHONIOENCODING="utf-8"
.venv\Scripts\python.exe prompt_builder.py "Qual o multiplicador de frete para a regiao Norte?"
```

**Chunks no contexto (resultado do retrieval):** PROC-042-v2 seção 2.1 (#1, score 0.3049), PROC-042-v1 seção 2.1 (#2, score 0.3260), FAQ Item 8, PROC-042-v2 seção 4, FAQ Item 27.

**Resposta do Claude:**

> O multiplicador de frete para a região **Norte** é **1.8**, conforme a tabela regional atualizada em novembro/2023, vigente a partir de 01/12/2023. (Fonte: PROC-042-v2-frete-especial-revisado, seção 2.1)
>
> **Atenção:** A versão anterior do procedimento (PROC-042-v1) registrava o multiplicador 1.6 para o Norte — esse valor está desatualizado e não deve ser utilizado. Para todos os cálculos vigentes, usar obrigatoriamente a versão v2. (Fonte: PROC-042-v2-frete-especial-revisado, seção 2.1; FAQ-atendimento, seção Item 8)

**Análise da resposta:**

O system prompt funcionou corretamente: apesar de ambas as versões (1.8 e 1.6) estarem no contexto, o Claude priorizou v2 e sinalizou explicitamente que v1 está desatualizado. O FAQ Item 8 reforçou essa decisão ("use a mais recente"). Melhor resultado dos 5 testes.

**Avaliação:**
- [x] Informou multiplicador 1.8 (v2, correto)?
- [x] NÃO informou multiplicador 1.6 (v1, desatualizado) como correto?
- [x] Citou PROC-042-v2 como fonte?
- [x] Mencionou que v2 é vigente a partir de 01/12/2023?
- [x] Se ambos os valores apareceram no contexto, priorizou corretamente a v2?

---

### Pergunta 5: Prazo adicional para frete especial

**Comando:**
```powershell
$env:PYTHONIOENCODING="utf-8"
.venv\Scripts\python.exe prompt_builder.py "Qual o prazo adicional para frete especial?"
```

**Chunks no contexto (resultado do retrieval):** PROC-042-v1 seção 3 (#1, score 0.3558 — desatualizado), PROC-042-v2 seção 3 (#2, score 0.3858 — correto), FAQ Item 32, PROC-042-v1 seção 4, FAQ Item 3. Ordem inversa ao T4: v1 ficou na frente de v2.

**Resposta do Claude:**

> O prazo adicional para frete especial é de **+3 dias úteis** sobre o prazo padrão da rota, para manuseio e roteirização de carga pesada acima de 500kg. (Fonte: PROC-042-v2-frete-especial-revisado, seção 3)
>
> **Atenção:** A versão anterior do procedimento (PROC-042-v1) previa apenas +2 dias úteis adicionais. A versão vigente é a v2, que revisou esse prazo para +3 dias úteis. Utilize obrigatoriamente a v2 como referência oficial (vigente a partir de 01/12/2023). (Fonte: PROC-042-v2-frete-especial-revisado, seção 3)

**Análise da resposta:**

Este foi o cenário de retrieval mais adverso: v1 (+2 dias, errado) apareceu em #1 e v2 (+3 dias, correto) em #2. O system prompt de prioridade v2 foi determinante — sem ele, a resposta seria +2 dias (incorreto). O Claude identificou e sinalizou a divergência entre versões. Evidência crítica do Problema 1 na Seção 8.

**Avaliação:**
- [x] Informou +3 dias úteis (v2, correto)?
- [x] NÃO informou +2 dias úteis (v1, desatualizado) como correto?
- [x] Citou PROC-042-v2 seção 3 como fonte?
- [x] Mencionou que se aplica a cargas acima de 500kg?

---

## Seção 8: Problemas Identificados e Correções Propostas

### Problema 1 — Contaminação entre versões do PROC-042

**Evidência esperada nos testes T4 e T5:** O retrieval por similaridade semântica retorna chunks de ambas as versões da PROC-042 porque os textos são semanticamente muito similares. Para a pergunta "Qual o multiplicador de frete para a região Norte?", espera-se que tanto a seção 2.1 do v1 (Norte=1.6) quanto a seção 2.1 do v2 (Norte=1.8) apareçam no top-5 — possivelmente nas posições #1 e #2.

**Por que é um problema:** O modelo recebe dois valores contraditórios no contexto. Mesmo com a instrução de priorizar v2 no system prompt, isso aumenta o risco de:
- Misturar valores na resposta ("o multiplicador varia entre 1.6 e 1.8")
- Confundir o usuário ao citar ambas as fontes
- Falhar em chamadas futuras se o system prompt for simplificado ou omitido

**Causa raiz:** Retrieval por similaridade semântica não discrimina versões de documentos. Versões diferentes de um procedimento têm embeddings próximos porque compartilham quase todo o vocabulário — apenas os valores numéricos diferem, e estes têm pouco peso no espaço semântico do all-MiniLM-L6-v2.

**Correções propostas (em ordem de complexidade):**

1. **Filtro por metadado no retrieval (mais simples):** Ao realizar buscas sobre procedimentos (`document_type == "procedure"`), filtrar apenas `version == "v2"`. O ChromaDB suporta filtros `where` nativamente:
   ```python
   # Em search.py, adicionar filtro condicional:
   results = collection.query(
       query_embeddings=query_embedding,
       n_results=n_results,
       where={"$and": [
           {"document_type": {"$ne": "procedure"}},  # não-procedure: sem filtro
           # OU
           # {"version": {"$eq": "v2"}}  # procedure: somente v2
       ]},
   )
   ```
   Alternativa mais direta: remover o PROC-042-v1 da ingestão e documentar a vigência nos metadados do v2.

2. **Reranking pós-retrieval:** Recuperar mais candidatos (ex: top-10) e aplicar um reranker que penaliza chunks com metadado `version == "v1"` em favor de `version == "v2"` quando o documento source é `PROC-042*`. Pode ser implementado com pontuação simples baseada em metadados antes de retornar os top-5 definitivos.

3. **Remoção da versão obsoleta da coleção:** Estratégia mais radical — não ingerir o PROC-042-v1 na coleção. Em vez disso, adicionar uma nota no chunk do v2 indicando que ele substituiu o v1. Isso elimina a contradição na fonte, mas perde o contexto histórico (relevante para chamados abertos antes de 01/12/2023, conforme a seção 5 do PROC-042-v2).

4. **Two-stage retrieval com filtro contextual:** Primeiro classificar o tipo de pergunta (frete vs. devolução vs. SLA) e depois aplicar filtros de metadado específicos para cada categoria antes do retrieval por similaridade.

---

### Problema 2 — Risco de corte de tabelas markdown

**Evidência:** As tabelas de multiplicadores regionais (seção 2.1 do PROC-042-v1 e v2) são o conteúdo mais crítico para perguntas de frete. Essas tabelas estão dentro de seções menores que 600 tokens, portanto não serão divididas pelo `chunk_large_sections()`. Contudo, para documentos com seções maiores (ex: SLA-2024 seção 2, que contém tabela grande), o algoritmo de chunking pode dividir a seção antes ou depois da tabela.

**Mitigação implementada:** O `ingest.py` já implementa a função `split_preserving_tables()` que detecta blocos de linhas começando com `|` e os trata como unidade atômica — uma tabela não é dividida mesmo que ultrapasse o limite de tokens. O metadado `has_table: True` é adicionado a chunks que contêm tabela, facilitando diagnóstico.

**Limitação residual:** Se uma seção contém texto de introdução + tabela e o texto de introdução por si só já excede 600 tokens, o algoritmo pode criar um chunk apenas com a introdução (sem a tabela) e outro apenas com a tabela (sem contexto). Para os documentos atuais da NovaTech, todas as seções com tabela são compactas o suficiente para não atingir esse limite.

**Correção proposta (se necessário):** Adicionar contexto da seção-pai ao início de cada sub-chunk ("_Seção 2.1 do PROC-042-v2 — Multiplicadores regionais:_") para que a tabela isolada mantenha semântica mesmo sem o parágrafo introdutório.

---

### Problema 3 — FAQ como fonte para informação crítica

**Evidência:** Para a pergunta T2 ("Cargas perigosas podem ser devolvidas?"), o FAQ-03 provavelmente aparece entre os top-5. O FAQ-03 afirma: "já tiveram casos em que o pessoal de Riscos autorizou exceção. Então não diga que é impossível — diga que precisa de tratamento especial."

**Por que é um problema:** Esse trecho é informal, não validado pelo Compliance e pode encorajar o atendente a usar linguagem ambígua com o cliente. O documento normativo (POL-001 seção 3.2) é inequívoco: cargas perigosas NÃO são elegíveis para devolução pelo processo padrão.

**Mitigação no sistema atual:** O system prompt sinaliza explicitamente a prioridade de documentos formais e identifica o FAQ como fonte informal. O metadado `document_type: faq` permite identificação programática.

**Correção proposta:** Adicionar um prefixo de aviso ao texto de cada chunk do FAQ durante a ingestão:
```python
if doc_config["document_type"] == "faq":
    chunk["text"] = "[FONTE INFORMAL — verificar na documentação oficial]\n\n" + chunk["text"]
```
Isso garante que o aviso apareça diretamente no contexto recebido pelo modelo, independentemente do system prompt.

---

---

### Problema 4 — Falha de recall para respostas numéricas diretas (descoberto na execução real)

**Evidência:** T1 e T3 revelaram que os chunks com as respostas mais diretas às perguntas **não apareceram nos top-5**:
- T1: seção 3.1 do POL-001 ("7 dias úteis após recebimento") ausente quando perguntado sobre "prazo de devolução para mercadorias normais"
- T3: seção 2 do SLA-2024 (tabela com valores numéricos de SLA por tier) ausente quando perguntado sobre "SLA para cliente Gold em chamado geral"

**Causa raiz:** O modelo all-MiniLM-L6-v2 gera embeddings baseados em significado semântico contextual. Chunks com respostas factuais curtas e numéricas ("7 dias úteis", "2h resposta / 24h resolução") têm embeddings "mais planos" do que chunks com prosa rica que discute o mesmo tema. O retrieval tende a favorecer seções procedimentais ou introdutórias — que têm mais vocabulário compartilhado com a query — em detrimento das seções que contêm o valor que responde à pergunta.

**Impacto:** Alta. As perguntas T1 e T3 são as mais frequentes em um atendimento real (prazo de devolução, SLA do cliente). O modelo não consegue responder corretamente sem os chunks 3.1 e SLA seção 2 no contexto.

**Correções propostas:**

1. **Hybrid retrieval (BM25 + embedding):** Combinar busca densa (embedding) com busca esparsa (BM25/TF-IDF). BM25 captura bem palavras-chave específicas ("prazo geral", "7 dias", "Gold") que o embedding suaviza. A fusão dos dois rankings via Reciprocal Rank Fusion (RRF) normalmente recupera os chunks factuais que o embedding puro perde.

2. **Query expansion:** Expandir a query com variações antes do embedding. Ex: "prazo de devolução para mercadorias normais" → adicionar "prazo geral" (o vocabulário da seção 3.1). Pode ser feito com um LLM gerador de queries alternativas ou com um dicionário de sinônimos de domínio.

3. **Aumentar n_results e usar reranker:** Recuperar top-20 com embedding e aplicar um cross-encoder reranker (ex: `cross-encoder/ms-marco-MiniLM-L-6-v2`) para reordenar os 20 candidatos. Cross-encoders comparam query e chunk diretamente e são muito mais precisos para relevância factual, ao custo de latência maior.

4. **Adicionar metadado de conteúdo e filtrar por tipo de pergunta:** Marcar chunks com `contains_numeric_answer=True` quando contêm tabelas de valores ou listas com dados numéricos. Para queries identificadas como "qual o X?" (pergunta de valor), priorizar esses chunks no retrieval.

---

### Síntese dos problemas por criticidade (atualizada após execução real)

| Problema | Criticidade | Impacto | Mitigação atual | Correção recomendada |
|----------|-------------|---------|-----------------|---------------------|
| Falha de recall para respostas numéricas (T1, T3) | **Crítica** | Modelo sem acesso ao prazo de 7 dias e aos valores de SLA Gold — resposta incorreta ou vazia | Nenhuma mitigação atual | Hybrid retrieval BM25 + embedding ou cross-encoder reranker |
| Contaminação v1/v2 do PROC-042 (T4, T5) | Alta | Contexto com valores contraditórios — risco de resposta com valor errado | System prompt instrui a usar v2 | Filtro de metadado `where={"version": "v2"}` para procedures |
| Falso positivo por similaridade semântica espúria (T2) | Alta | Chunk irrelevante em #1 consome espaço de contexto e pode confundir o modelo | System prompt instrui a usar fontes formais | Filtro por `document_type` na query, ou threshold mínimo de score |
| FAQ como fonte primária | Média | Orientação imprecisa para situações críticas | System prompt sinaliza FAQ como informal | Prefixo de aviso nos chunks do FAQ durante ingestão |
| Corte de tabelas | Baixa | Tabela parcial sem contexto | `split_preserving_tables()` já implementado | Adicionar contexto da seção no início de sub-chunks |
