# Histórico de Iteração — Análise de Viabilidade RAG NovaTech

**Documento referenciado:** `exercicio-1.1-analise-viabilidade.md`  
**Data da iteração:** 2026-06-05  
**Participantes:** Rafael Souza (autor) · Claude Sonnet 4.6 (revisor)  

---

## 1. Contexto

Após a produção da versão inicial (v1) da análise de viabilidade, foi solicitada uma revisão crítica ao Claude com o objetivo de identificar pontos fracos, estimativas otimistas e riscos não considerados antes de incorporar o feedback em uma v2 do documento.

---

## 2. Prompt de Revisão Utilizado

**Prompt enviado ao Claude (iteração real):**

```
faça uma revisão na analise exercicio-1.1-analise-viabilidade.md, identifique os pontos
fracos, estimativas otimistas, demais riscos que não foram previamente consideradas.
incorpore o feedback na analise originando a versão 2.
valide comigo os pontos encontrados
```

**Nota sobre engenharia de prompt:** O prompt acima foi o utilizado na iteração real — funcional, mas informal. Para referência, a versão estruturada equivalente seria:

```
Você é um Tech Lead especialista em sistemas RAG e LLMs com experiência em domínios
logísticos regulados (ANTT, LGPD, controle de versão de procedimentos operacionais).

Analise criticamente a análise técnica de viabilidade abaixo e:

1. Identifique pontos fracos ou lacunas na análise técnica
2. Aponte estimativas que parecem otimistas sem justificativa adequada
   (tokens, percentuais, parâmetros de configuração)
3. Liste riscos técnicos, operacionais ou legais não considerados
4. Sugira refinamentos concretos e acionáveis para ao menos 3 pontos

Para cada achado, indique: área afetada, descrição do problema e sugestão de melhoria.
Valide os achados comigo antes de propor incorporação ao documento.

[CONTEÚDO DO DOCUMENTO v1]
```

Ambos os prompts geraram o mesmo ciclo de revisão; a versão estruturada torna a intenção de revisão explícita e reduz risco de resposta genérica em iterações futuras.

---

## 3. Achados da Revisão (validados antes da incorporação)

A revisão cruzou o documento v1 com os documentos NovaTech de referência (PROC-042-v2, POL-001, SLA-2024) para verificar tanto a precisão técnica quanto a precisão de domínio.

### 3.1 Erro Estrutural

| ID | Descrição |
|----|-----------|
| E1 | Subseções da "Seção 2 — Análise por Tipo de Fonte" numeradas incorretamente como 3.1, 3.2, 3.3, 3.4 (número do pai errado). |

### 3.2 Pontos Fracos Técnicos

| ID | Área | Descrição |
|----|------|-----------|
| A1 | OCR | Threshold de 50 caracteres/página para detecção de PDFs escaneados produz falsos negativos em documentos com cabeçalho/rodapé textual e corpo escaneado. |
| A2 | Extração de PDF | `pdfplumber.extract_tables()` não detecta tabelas renderizadas como vetores gráficos — a perda é silenciosa, sem erro nem `conteudo_visual: true`. |
| A3 | Confluence | `confluence2md` é dependência de alto risco: baixíssima manutenção; uma quebra de API do Confluence pode paralisar toda a ingestão da wiki. |
| A4 | Avaliação | Sem plano de avaliação de retrieval (precision@K, recall@K, ground truth). Impossível saber se o sistema funciona ou apenas parece funcionar. |
| A5 | Ciclo de vida | Sem estratégia de re-indexação. Vetores desatualizados permanecem no índice indefinidamente após atualização de documentos-fonte. |
| A6 | Respostas | Sem mecanismo de abstain: quando retrieval retorna chunks de baixa similaridade, o LLM ainda gera resposta confiante. |
| A7 | Fontes | FAQ-Atendimento ausente da análise, apesar de ser o documento mais consultado pelo atendimento — e o de maior risco de desatualização. |
| A8 | Retrieval | Sem estratégia para consultas multi-hop que exigem combinar informações de múltiplos documentos. |
| A9 | Retrieval | Busca puramente semântica falha em termos exatos críticos como "PROC-042", "CT-e", "ramal 4500". Sem retrieval híbrido (BM25 + denso). |

### 3.3 Estimativas Otimistas

| ID | Parâmetro | Valor v1 | Revisão |
|----|-----------|----------|---------|
| B1 | Páginas por PDF | 10 páginas/doc | Procedimentos operacionais de logística costumam ter 20–30 páginas. Estimativa central revisada para 20 páginas. |
| B2 | Palavras por página | 250 palavras | Não considera inflação de tokens na conversão de tabelas para markdown (~3x por tabela com 12+ colunas). |
| B3 | Razão tokens/palavra | 1,33 tokens/palavra | Para português técnico com tokenizador cl100k, razão real é ~1,5–2,0 tokens/palavra. Subestimativa de 13–50%. |
| B4 | System prompt | ~2.000 tokens | System prompt completo NovaTech (persona, regras de domínio, abstain, notas de FAQ, transição PROC-042) alcança ~4.000 tokens. |
| B5 | PDFs escaneados | ~15% da base | Arquivos logísticos com histórico em papel podem ter 30–40% de documentos escaneados. |

**Impacto consolidado nas estimativas de tokens:**

| | v1 | v2 (central) | v2 (intervalo) |
|--|-----|-------------|----------------|
| Total da base | ~3,8M tokens | ~11,4M tokens | 4M – 23M tokens |

### 3.4 Riscos Não Considerados

| ID | Risco | Criticidade |
|----|-------|-------------|
| C1 | Desatualização silenciosa: sem ciclo de re-indexação, o sistema serve conteúdo desatualizado com confiança total. PROC-043 está explicitamente em revisão pelo Compliance. | Alta |
| C2 | Período de transição PROC-042 não modelado: chamados abertos antes de 01/12/2023 usam v1; novos usam v2. Filtro por `data_vigencia` não resolve sem a data de abertura do chamado. | Alta |
| C3 | LGPD/PII: documentos corporativos podem conter CPF, endereços, dados de motoristas. Sem etapa de scrubbing antes da indexação. | Alta |
| C4 | Controle de acesso: Confluence tem permissões por página. Indexação cega expõe conteúdo restrito a usuários não autorizados. | Alta |
| C5 | Sem estimativa de custo operacional: sem base financeira para decisão de make-vs-buy e escolha de modelo. | Média |
| C6 | Consultas ambíguas sem clarificação: "carga especial" pode ser PROC-042, POL-001 ou carga refrigerada — sem estratégia de desambiguação. | Média |
| C7 | Sem deduplicação de chunks: reindexação acidental duplica vetores, distorcendo resultados de retrieval. | Média |

---

## 4. Confirmação do Autor

Todos os achados foram apresentados ao autor para validação antes da incorporação.  
**Resposta:** *"Concordo com os pontos indicados, incorpore na analise e se possivel encontre estrategias para corrigir os pontos indicados"* — Rafael Souza, 2026-06-05.

---

## 5. Alterações Incorporadas na v2

### Estrutura do documento

- Numeração de subseções corrigida de 3.x para 2.x.
- Adicionadas três seções: §6 Avaliação de Qualidade de Retrieval, §7 Ciclo de Vida do Índice e §8 Riscos e Mitigações.
- Seção de histórico reformulada de "Histórico de Iteração" para "Histórico de Revisões" com tabela de changelog por versão.
- Labels `(novo)` e `(recomendação nova)` removidos do corpo do documento — informação transferida para o changelog.

### Análise por fonte (Seção 2)

| Seção | Achado | Estratégia incorporada |
|-------|--------|----------------------|
| §2.1 PDFs | A2 — tabelas como vetores gráficos | Detecção por bounding box via PyMuPDF: regiões sem texto > 10% da área da página recebem `conteudo_visual: true`, unificando o marcador para fluxogramas e tabelas-gráfico. |
| §2.2 OCR | A1 — threshold de 50 chars | Substituído por razão `texto_extraído / área_de_conteúdo_estimada` por página; roteia para OCR se razão < 0,05 em > 30% das páginas. |
| §2.2 OCR | B5 — confiança mascarando campos | Score de confiança calculado por região de tabela (não por documento); campos em regiões < 65% recebem metadado `campo_critico_baixa_confianca: true`. |
| §2.3 Confluence | A3 — `confluence2md` frágil | Parsing próprio via BeautifulSoup como abordagem primária; `confluence2md` rebaixado a referência de implementação. Suite de 20 páginas-teste em CI. |
| §2.5 FAQ (novo) | A7 — FAQ ausente | Nova seção com estratégia: metadado `confiabilidade: informal`, nota de rodapé automática no assistente, detecção de conflito semântico com documentos normativos, revisão manual mensal. |

### Estimativas revisadas (Seção 3)

| Parâmetro | v1 | v2 |
|-----------|----|----|
| Razão tokens/palavra | 1,33 | 1,5–2,0 |
| Páginas por PDF (central) | 10 | 20 |
| Total de tokens (central) | ~3,8M | ~11,4M |
| System prompt | ~2.000 tokens | ~4.000 tokens |
| Modelo de referência | GPT-4o 128k | Claude Sonnet 200k |

### Estratégia de chunking (Seção 5)

- Adicionado chunk ID determinístico (SHA-256) para deduplicação e atualização controlada.
- Overlap zero definido explicitamente em bordas de chunks de tabela.
- Cinco campos novos nos metadados: `chunk_id`, `data_indexacao`, `campo_critico_baixa_confianca`, `confiabilidade`, `apenas_chamados_legados`, `permissoes_grupos`.

### Avaliação de qualidade de retrieval (Seção 6 — nova)

- Métricas definidas: Precision@5, Recall@5, MRR, Hit Rate com metas iniciais.
- Ground truth: 30–50 pares (pergunta, `chunk_id_correto`) cobrindo cenários críticos NovaTech.
- Retrieval híbrido BM25 + denso com Reciprocal Rank Fusion (RRF), α = 0.3 inicial.

### Ciclo de vida do índice (Seção 7 — nova)

- Triggers de atualização por fonte: webhooks para SharePoint/Excel, polling diário para Confluence, revisão manual mensal para FAQ.
- Processo de re-indexação incremental baseado em comparação de `chunk_id`.
- Tratamento da coexistência PROC-042 v1/v2 via metadado `apenas_chamados_legados`.

### Riscos e mitigações (Seção 8 — nova)

| Risco (ID) | Mitigação incorporada |
|------------|-----------------------|
| C1 / A5 — Desatualização silenciosa | Ciclo de re-indexação com webhooks + processo de diff por chunk_id (§7). |
| C2 — Transição PROC-042 | Metadado `apenas_chamados_legados: true` nos chunks v1 + instrução few-shot no system prompt para perguntar data do chamado. |
| C3 — LGPD/PII | Etapa de PII detection com `presidio-analyzer` antes da indexação; substituição por placeholders estruturados. |
| C4 — Controle de acesso | Metadado `permissoes_grupos` populado via API de permissões do Confluence; filtro pré-busca no retrieval. |
| C5 — Custo não estimado | Tabela de estimativa por item: embedding, re-indexação, inferência e OCR (~$88 no primeiro mês). |
| C6 — Consultas ambíguas | Detecção de ambiguidade por divergência de fontes no top-3; fluxo de clarificação quando diferença de score < 0.05. |
| A6 — Alucinação confiante | Threshold mínimo de similaridade 0.70; resposta de abstain padronizada; log de queries abaixo do threshold. |
| A8 — Multi-hop reasoning | Instrução de raciocínio em cadeia no system prompt; retrieval ampliado (12–15 chunks) com diversidade de fonte para queries compostas. |
| A9 — Retrieval puramente semântico | Retrieval híbrido BM25 + denso com RRF (§6). |

---

## 6. Observações sobre o Processo

- A revisão foi conduzida em modo de validação incremental: achados apresentados ao autor antes da incorporação, sem modificar o documento original até confirmação explícita.
- O cruzamento com os documentos NovaTech (PROC-042-v2, POL-001, SLA-2024) foi fundamental para identificar os riscos de domínio (C2 — transição, A7 — FAQ, instabilidade da PROC-043).
- A estimativa de tokens da v1 subestimava a base em ~3x na estimativa central. A revisão não altera a conclusão de viabilidade, mas impacta o dimensionamento do pipeline de ingestão e os custos de processamento.
