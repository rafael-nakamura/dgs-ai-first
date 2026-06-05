# Análise de Viabilidade — Pipeline RAG NovaTech

**Projeto:** Assistente de IA para Atendimento Logístico — NovaTech  
**Data:** 2026-06-05  
**Autor:** Rafael Souza  
**Versão:** v2  

---

## 1. Introdução

A NovaTech opera em um ambiente logístico de alta complexidade, onde atendentes precisam consultar rapidamente regras de transporte, multiplicadores regionais, procedimentos vigentes e SLAs de clientes. A base documental acumulada — procedimentos operacionais, wikis internas, planilhas de tarifação e FAQs informais — contém informação crítica dispersa em formatos heterogêneos, tornando a consulta manual lenta e sujeita a erros.

O objetivo desta análise é avaliar a viabilidade técnica de um pipeline RAG (Retrieval-Augmented Generation) que centralize essa base documental em um vector store, permitindo que um atendente faça perguntas em linguagem natural e receba respostas precisas, rastreáveis e contextualizadas. A análise examina cada tipo de fonte de dados (cinco tipos identificados nesta versão), revisa as estimativas de volume em tokens com intervalos de confiança, discute o orçamento de contexto disponível por consulta, propõe uma estratégia de chunking adaptada ao domínio NovaTech e endereça riscos operacionais, legais e de qualidade não cobertos na v1.

---

## 2. Análise por Tipo de Fonte

### 2.1 PDFs com Tabelas Complexas

**Desafio específico**

Os ~800 PDFs da NovaTech incluem tabelas com 15 ou mais colunas e fluxogramas incorporados como imagem. Bibliotecas de extração de texto padrão (como PyPDF2 ou pdfplumber) tendem a achatar tabelas em sequências lineares de caracteres, perdendo o alinhamento coluna-linha. Um segundo vetor de falha identificado na v2: PDFs gerados por Acrobat ou Word frequentemente renderizam tabelas como vetores gráficos (não como objetos de texto), tornando-as invisíveis ao `extract_tables()` — a perda é silenciosa, sem erro nem aviso, diferente dos fluxogramas que ao menos são visualmente óbvios.

**Impacto na qualidade de retrieval**

Quando o texto de uma tabela é linearizado incorretamente, o embedding gerado mistura valores de colunas distintas, produzindo vetores semânticos imprecisos. Uma consulta sobre o multiplicador regional para a zona Norte pode recuperar um chunk com o valor correto misturado com dados de outra coluna, induzindo resposta errada. Tabelas renderizadas como vetores gráficos não são extraídas de forma alguma, criando lacunas análogas às dos fluxogramas, mas sem o marcador `conteudo_visual: true` — a lacuna permanece invisível ao operador do sistema.

**Estratégia de tratamento concreta**

1. Usar pdfplumber com extração explícita de tabelas (`extract_tables()`), preservando a estrutura linha × coluna como markdown antes do chunking.
2. Implementar fallback de detecção de conteúdo visual não-textual: após extração, comparar o bounding box das regiões sem texto extraído com regiões de path/clip no PDF (via PyMuPDF/fitz). Se uma região represente mais de 10% da área da página e não contenha texto extraível, sinalizá-la como `conteudo_visual: true` — independente de ser fluxograma ou tabela gráfica. Esse marcador unificado garante que ambos os casos entrem na mesma fila de revisão.
3. Para cada tabela identificada, gerar um chunk dedicado com metadado `tipo: tabela`, `documento_origem` e `secao`. Tabelas nunca são cortadas no meio — a tabela inteira compõe um único chunk, mesmo que exceda o tamanho padrão (ver Seção 5).
4. Páginas marcadas como `conteudo_visual: true` entram em fila de revisão para tratamento futuro com modelo multimodal (ex: Claude com visão) ou descrição manual.

---

### 2.2 PDFs Escaneados

**Desafio específico**

Aproximadamente 15% dos PDFs (~120 documentos) são digitalizações de papel sem camada de texto selecionável. Este percentual pode ser maior em arquivos logísticos com histórico de documentação física — o valor de 15% é uma estimativa inicial que deve ser validada por amostragem antes de dimensionar o pipeline de OCR. A qualidade da digitalização varia: documentos mais antigos podem ter inclinação, manchas ou resolução insuficiente.

Dois riscos identificados na v2 e ausentes na v1:

- **Falsos negativos na detecção:** o threshold de <50 caracteres por página produz falsos negativos em PDFs com cabeçalho/rodapé textual mas corpo escaneado. Um documento de 10 páginas com rodapé de 30 caracteres em cada página acumula 300 caracteres totais e passa no filtro, com 90% do conteúdo não extraído.
- **Confiança média mascara campos críticos:** o Tesseract reporta `mean_conf` por documento, mas um documento com média de 74% pode ter o campo "Multiplicador Norte" com confiança de 45%. Aprovar o documento inteiro pelo threshold médio é insuficiente em domínio onde campos numéricos específicos têm alto impacto operacional.

**Impacto na qualidade de retrieval**

Documentos com falso negativo de detecção são indexados com conteúdo vazio ou ruidoso, criando chunks que aumentam o índice sem contribuir semanticamente. Pior: se o motor de busca recuperar um chunk vazio como candidato, o modelo receberá contexto inútil no lugar de informação válida. Em domínio logístico onde regulamentações ANTT e procedimentos vigentes são críticos, a ausência de um documento por falha de OCR pode ser operacionalmente grave.

**Estratégia de tratamento concreta**

1. Substituir o threshold único (<50 chars/página) por detecção binária por página: calcular a razão `texto_extraído / área_de_conteúdo_estimada`. Se a razão for inferior a 0,05 em mais de 30% das páginas do documento, rotear todo o documento para OCR — independente do total de caracteres extraídos.
2. Usar Tesseract 5 (ou Azure Document Intelligence para documentos de alta criticidade) com configuração de idioma `por` e pré-processamento: binarização, correção de inclinação (deskew) e denoising via OpenCV.
3. Aplicar score de confiança por região, não apenas por documento: após OCR, identificar regiões de tabela via heurística de espaçamento; calcular `mean_conf` por região. Campos em regiões de tabela com confiança abaixo de 65% recebem metadado `campo_critico_baixa_confianca: true` e entram em fila de revisão prioritária — separada da fila geral de documentos com baixa confiança média.
4. Registrar no metadado do chunk: `origem_ocr: true`, `confianca_ocr_media: <valor>`, `paginas_baixa_confianca: [lista]`, para que o re-ranker possa aplicar penalização de score nos chunks afetados.

---

### 2.3 Wiki do Confluence

**Desafio específico**

As ~400 páginas da wiki usam macros customizadas do Confluence (`{status}`, `{jira}`, `{expand}`) e links internos relativos. A exportação via API REST retorna Storage Format (XML proprietário) com macros não renderizadas, produzindo ruído sintático no texto extraído. Links internos referenciam páginas pelo ID numérico, não pelo título.

Um risco operacional identificado na v2: a biblioteca `confluence2md` — referenciada na v1 como opção primária — tem baixíssima atividade de manutenção (menos de 5 commits nos últimos 2 anos no repositório público). O Confluence atualiza seu Storage Format com frequência; uma quebra de API ou mudança de schema pode paralisar toda a ingestão da wiki sem rota de escape documentada. Usar essa biblioteca como dependência primária em um pipeline de produção é um risco operacional inaceitável para um sistema de atendimento crítico.

**Impacto na qualidade de retrieval**

Macros não tratadas aparecem no texto como strings como `{status:colour=Green|title=Ativo}`, que contaminam os embeddings com tokens irrelevantes. Links internos não resolvidos significam que um chunk pode referenciar outra página sem que o pipeline saiba que precisa incluir aquela página como contexto complementar.

**Estratégia de tratamento concreta**

1. Substituir `confluence2md` por parsing próprio via BeautifulSoup: exportar com `expand=body.storage`, parsear o XML resultante e aplicar transformações explícitas por tipo de tag Confluence (`ac:structured-macro`, `ac:link`, `ac:image`). Essa abordagem é mais verbosa, mas totalmente controlada e desacoplada de dependências externas frágeis.
2. Usar `confluence2md` apenas como referência de implementação para identificar os padrões de macro mais comuns, nunca como dependência de runtime.
3. Manter um conjunto de 20 páginas-teste representativas (cobrindo macros mais usadas: `{status}`, `{jira}`, `{expand}`, tabelas, blocos de código) e executar esses testes a cada atualização do Confluence. Alertas automáticos em CI se a taxa de extração degradar.
4. Resolver links internos no momento da exportação: para cada `ac:link page-id="XXXX"`, buscar o título da página referenciada via API e substituir pelo título; registrar o grafo de dependência para uso futuro em re-ranking.
5. Incluir metadados por chunk: `espaco_confluence`, `titulo_pagina`, `ultima_atualizacao`, `url_canonical`, `permissoes_grupos` (fundamental para controle de acesso, ver Seção 8.4).

---

### 2.4 Planilhas Excel (.xlsx)

**Desafio específico**

As ~50 planilhas contêm fórmulas interdependentes entre abas. A leitura com openpyxl captura valores calculados na data da exportação, mas perde o contexto de qual fórmula gerou o valor. Planilhas de tarifação frequentemente têm cabeçalhos mesclados em múltiplas linhas que pandas não interpreta corretamente sem configuração explícita.

**Impacto na qualidade de retrieval**

Uma planilha de multiplicadores regionais exportada sem tratamento de cabeçalho gera chunks onde a coluna "Norte" está associada ao valor errado de linha. Se um atendente perguntar sobre o multiplicador da zona Norte conforme PROC-042-v2 (valor correto: 1.8), um chunk mal estruturado pode retornar o valor 1.6 da versão v1 que eventualmente esteja em outra aba.

**Estratégia de tratamento concreta**

1. Usar openpyxl com `data_only=True`; documentar `data_snapshot` no metadado — os valores refletem a planilha naquela data e a data de exportação é o prazo de validade implícito das informações.
2. Detectar e tratar cabeçalhos mesclados: identificar células com `cell.merged_cells` e propagar o valor do cabeçalho para todas as colunas mescladas antes da conversão para markdown.
3. Converter cada aba em uma tabela markdown autossuficiente, com o nome da aba como título de seção. Cada aba torna-se no mínimo um chunk com metadados `planilha_origem`, `aba`, `data_snapshot`, `versao_procedimento` (quando aplicável).
4. Gerar um chunk de "índice da planilha" descrevendo o propósito de cada aba e as dependências entre elas — esse chunk é recuperado primeiro quando a pergunta é sobre a planilha como um todo.

---

### 2.5 FAQ-Atendimento (Identificado na v2)

**Desafio específico**

O FAQ-Atendimento é um documento de alta rotatividade operacional ausente da análise v1, mas provavelmente o mais lido pelo time de atendimento no dia a dia. Suas características o tornam um caso especial de risco: (a) produzido informalmente pelo time de atendimento, sem processo de validação formal pela Diretoria de Operações; (b) pode conter simplificações ou interpretações incorretas de regras presentes em POL-001, PROC-042 ou SLA-2024; (c) tem alta probabilidade de desatualização sem aviso, pois não segue o ciclo de revisão dos documentos normativos.

Indexar o FAQ sem distinção dos documentos normativos é um risco direto de resposta incorreta: o LLM não distingue fonte informal de documento formal quando ambos retornam score similar no retrieval.

**Impacto na qualidade de retrieval**

Se um chunk do FAQ-Atendimento disser "prazo de devolução é 5 dias" e o POL-001 disser "7 dias úteis", e ambos retornarem com score alto para a mesma pergunta, o modelo pode sintetizar uma resposta ambígua ou privilegiar o chunk com melhor posição no contexto.

**Estratégia de tratamento concreta**

1. Indexar o FAQ-Atendimento com metadado `confiabilidade: informal` e `requer_validacao: true`.
2. No system prompt do assistente, incluir instrução explícita: respostas baseadas em chunks com `confiabilidade: informal` devem ser acompanhadas de nota: *"Esta informação provém de documento informal. Em caso de dúvida, consulte [documento normativo correspondente] ou seu supervisor."*
3. Implementar detecção de conflito semântico no pipeline de ingestão: ao indexar novos chunks do FAQ, comparar semanticamente com chunks dos documentos normativos. Se a similaridade for alta mas os valores numéricos divergentes (ex: FAQ cita "5 dias", POL-001 cita "7 dias úteis"), gerar alerta de inconsistência para revisão manual antes de publicar o chunk.
4. Definir responsável pela revisão periódica do FAQ com frequência mínima mensal, e registrar a data de revisão no metadado `ultima_revisao_manual`.

---

## 3. Estimativa de Tokens da Base (Revisada)

A estimativa v1 usava premissas pontuais que subestimavam três fatores: (1) número de páginas por PDF, (2) inflação de tokens gerada pela conversão de tabelas para markdown, e (3) a razão tokens/palavra para português técnico no tokenizador cl100k. Esta versão apresenta intervalos de confiança e exige amostragem antes de confirmar.

**Correção na razão tokens/palavra**

O tokenizador cl100k (usado por GPT-4o e modelos compatíveis) tokeniza português com eficiência inferior ao inglês devido à morfologia verbal rica e caracteres acentuados. A razão real para português técnico é ~1,5–2,0 tokens/palavra, não 1,33 como assumido na v1. Esta correção eleva todas as estimativas em 13–50%.

**Correção na inflação de markdown para tabelas**

Uma tabela com 12 colunas × 15 linhas convertida para markdown ocupa ~900–1.200 tokens para o mesmo conteúdo que, em PDF linearizado sem estrutura, produziria ~300–400 tokens. O fator de inflação de tabelas é ~3x. Para PDFs com alta densidade de tabelas, este fator precisa ser aplicado à proporção de conteúdo tabular — aumentando a estimativa de PDFs em ~20% adicionais.

```
PDFs (800 documentos):
  Conservadora: 800 × 10 páginas × 250 palavras × 1,5 tokens/palavra =  3.000.000 tokens
  Central:      800 × 20 páginas × 300 palavras × 1,7 tokens/palavra =  8.160.000 tokens
  Alta:         800 × 30 páginas × 400 palavras × 2,0 tokens/palavra = 19.200.000 tokens

  [Fator de inflação de tabelas (+20% à estimativa central) → ~9.800.000 tokens]

Wiki Confluence (400 páginas):
  Conservadora: 400 × 1.000 palavras × 1,5 =    600.000 tokens
  Central:      400 × 1.500 palavras × 1,7 =  1.020.000 tokens
  Alta:         400 × 3.000 palavras × 2,0 =  2.400.000 tokens

Planilhas Excel (50 planilhas):
  ALTA INCERTEZA — amostrar 5 planilhas reais antes de confirmar
  Conservadora:                                  300.000 tokens
  Central:                                       500.000 tokens
  Alta:                                        1.500.000 tokens

FAQ-Atendimento (documento único):
  Estimativa:                               50.000–100.000 tokens

Total (estimativa central):
  9.800.000 + 1.020.000 + 500.000 + 75.000 ≈ 11.400.000 tokens (~11,4M tokens)

  Intervalo provável: 4M – 23M tokens
  (vs. 3,8M estimados na v1 — revisão de +200% na estimativa central)
```

**Revisão da conclusão de indexabilidade**

O intervalo central de ~11M tokens não altera a conclusão de indexabilidade — vector stores indexam centenas de bilhões de vetores sem dificuldade. O mecanismo de retrieval permanece indispensável. O que muda é o escopo do pipeline de ingestão: processar 11M+ tokens com tabelas e OCR exige tempo de processamento e custo de API materialmente maiores do que a v1 sugeria (ver Seção 8.5 para estimativa de custo).

**Ação obrigatória antes de confirmar estimativas em produção**

Amostrar 10 PDFs representativos (incluindo 2 com alta densidade de tabelas, 2 escaneados), 5 páginas de Confluence e 3 planilhas Excel. Medir o token count real pós-processamento e recalibrar as estimativas com base nos dados reais.

---

## 4. Orçamento de Contexto por Query (Revisado)

Esta análise usa como referência a janela de contexto do Claude Sonnet (200.000 tokens), modelo recomendado para a implementação NovaTech pela sua janela longa e capacidade de seguir instruções complexas de domínio. A v1 usava GPT-4o (128.000 tokens) como referência.

```
Janela total disponível:                       200.000 tokens

Subtrações fixas por consulta:
  System prompt (completo NovaTech):    ~4.000 tokens  [v1 estimava 2.000 — revisado]
  Pergunta do atendente:                ~1.000 tokens
  Histórico de conversa (variável):         ~X tokens

Disponível para chunks de contexto:          ~195.000 tokens (sem histórico)
```

**Por que o system prompt é ~4.000 tokens?**

Um system prompt completo para o assistente NovaTech inclui: persona e tom de resposta, lista de tiers válidos (Gold/Silver/Standard — sem Platinum), regras de carga perigosa (ramal 4500), instrução de citar sempre o documento de origem, instrução de abstain quando chunks têm baixa similaridade, formato de saída, regras de período de transição PROC-042, e instrução de nota de rodapé para conteúdo de FAQ informal. Esse conjunto realista não cabe em 2.000 tokens.

**Quantos chunks cabem e quantos devemos usar?**

Com chunks de 600 tokens, cabem teoricamente ~325 chunks no espaço disponível. Na prática, a recomendação permanece de **5 a 10 chunks por consulta** para evitar ruído e o efeito lost-in-the-middle. A janela de 200k não implica usar mais chunks — implica que conversas longas têm mais espaço para histórico sem comprimir o retrieval.

**Efeito lost-in-the-middle**

Estudos com LLMs de janela longa mostram que o modelo atribui mais peso ao conteúdo no início e no fim do contexto do que ao conteúdo no meio. Estratégia de posicionamento concreta:
- **Posição 1:** chunk mais relevante para a pergunta (maior score de similaridade cossenoidal)
- **Posições 2 a N-1:** chunks de suporte (contexto complementar, menor relevância)
- **Posição N (último):** segundo chunk mais relevante ou chunk de validação
- Nunca posicionar o chunk mais crítico no meio da lista

**Risco de context rot em conversas longas**

Com janela de 200k, conversas de atendimento típicas (~20 turnos × 1.000 tokens/turno = 20.000 tokens de histórico) são gerenciáveis sem truncagem. Para conversas excepcionalmente longas (>100 turnos), manter janela deslizante dos últimos 50 turnos + sumário comprimido dos anteriores.

---

## 5. Estratégia de Chunking Recomendada (Atualizada)

### Método

Chunking por seção semântica, com split nos marcadores de cabeçalho markdown `##` e `###`, complementado por chunk ID único e deduplicação por hash de conteúdo.

### Justificativa

Os PDFs da NovaTech são procedimentos operacionais com seções numeradas (ex: 3.1, 3.2, PROC-042-v2 Seção 4). Cada seção é uma unidade de significado completa: define uma regra, um SLA ou um fluxo. O chunking por tamanho fixo quebraria regras no meio — por exemplo, separando a condição ("Se o cliente é Gold") da consequência ("então o SLA é 2h para incidente crítico"), enviando ao modelo apenas metade da informação. Isso é especialmente grave em domínio logístico onde regras incompletas geram atendimento incorreto.

### Parâmetros

| Parâmetro | Valor | Racional |
|-----------|-------|---------|
| Tamanho máximo | 600 tokens | Seções que ultrapassam são divididas no parágrafo mais próximo do limite |
| Overlap entre chunks adjacentes | 15–20% (~90–120 tokens) | Preserva contexto de fronteira entre seções relacionadas |
| Tamanho mínimo | 100 tokens | Seções muito curtas são mergeadas com a seção seguinte |
| Tabelas | Chunk dedicado, sem corte | Tabela inteira = 1 chunk, mesmo que exceda 600 tokens |
| Overlap adjacente a tabelas | Zero | Início e fim de tabela são fronteiras semânticas duras; overlap criaria mistura de contexto tabular com prosa |

### Chunk ID e Deduplicação (novo na v2)

Cada chunk recebe um ID determinístico calculado como:

```
chunk_id = SHA-256(documento_origem + secao + conteudo_normalizado)
```

Antes de indexar, o pipeline verifica se o `chunk_id` já existe no vector store:
- **Hash idêntico:** conteúdo não mudou, skip silencioso — sem custo de embedding.
- **Hash diferente, mesma seção:** conteúdo alterado — deletar vetor antigo, inserir novo (base do ciclo de atualização, ver Seção 7).
- **Seção ausente no novo processamento:** documento teve seção removida — deletar vetor correspondente.

Esse mecanismo elimina duplicatas por re-indexação acidental e garante que o índice reflita exatamente o estado atual dos documentos.

### Metadados obrigatórios por chunk

```json
{
  "chunk_id": "sha256-abc123...",
  "documento_origem": "PROC-042-v2.pdf",
  "secao": "4.2",
  "versao": "v2",
  "data_vigencia": "2023-12-01",
  "data_indexacao": "2026-06-05",
  "tipo": "regra | tabela | fluxo | faq",
  "conteudo_visual": false,
  "origem_ocr": false,
  "confianca_ocr_media": null,
  "campo_critico_baixa_confianca": false,
  "confiabilidade": "normativo | informal",
  "apenas_chamados_legados": false,
  "permissoes_grupos": ["atendimento", "operacoes"]
}
```

**Campos adicionados na v2:**
- `chunk_id`: identificador único para deduplicação e atualização controlada.
- `data_indexacao`: data em que o chunk foi indexado — permite detectar staleness.
- `campo_critico_baixa_confianca`: sinaliza campos numéricos com OCR de baixa confiança em regiões de tabela.
- `confiabilidade`: diferencia documentos normativos (POL-001, PROC-042, SLA-2024) de informais (FAQ-Atendimento).
- `apenas_chamados_legados`: `true` nos chunks do PROC-042-v1 — limitam sua recuperação a consultas sobre chamados anteriores a 01/12/2023.
- `permissoes_grupos`: grupos autorizados a receber este chunk no retrieval (base para controle de acesso).

O campo `versao` combinado com `data_vigencia` é crítico para resolver contradições entre versões: se o vector store indexar tanto PROC-042-v1 (multiplicador Norte = 1.6) quanto PROC-042-v2 (multiplicador Norte = 1.8), o filtro por `apenas_chamados_legados` e `data_vigencia` determina qual versão aplicar para cada consulta.

---

## 6. Avaliação de Qualidade de Retrieval

Sem métricas objetivas, é impossível saber se o pipeline recupera os chunks corretos ou apenas parece funcionar. Esta seção define o plano de avaliação mínimo para o go-live.

### Métricas de retrieval

| Métrica | Definição | Meta inicial |
|---------|-----------|-------------|
| Precision@5 | % dos 5 chunks recuperados que são relevantes à pergunta | ≥ 80% |
| Recall@5 | % dos chunks relevantes existentes que aparecem nos top 5 | ≥ 70% |
| MRR (Mean Reciprocal Rank) | Inverso da posição média do primeiro chunk correto | ≥ 0,7 |
| Hit Rate | % de perguntas onde ao menos 1 chunk relevante está no top 5 | ≥ 90% |

### Ground truth: conjunto de avaliação

Criar um conjunto de 30–50 pares (pergunta, `chunk_id_correto`) cobrindo os cenários críticos do domínio NovaTech:

- Multiplicador regional por zona (Norte = 1.8 conforme PROC-042-v2 §2.1)
- Regras de devolução de carga perigosa (POL-001 §3.2 → Gestão de Riscos ramal 4500)
- SLA por tier de cliente (SLA-2024 §2)
- Condições de desconto de volume (PROC-042-v2 §4)
- Período de transição PROC-042 (chamados antes vs. depois de 01/12/2023)

Este conjunto deve ser construído manualmente por um atendente experiente antes do go-live, e expandido continuamente com perguntas reais que geraram respostas incorretas em produção.

### Retrieval híbrido: BM25 + denso

Busca puramente semântica falha em termos exatos críticos como "PROC-042", "CT-e", "ANTT Resolução nº 5.947", "ramal 4500". Um atendente que digitar "PROC-042" pode não recuperar o chunk correto se a similaridade cossenoidal não coincidir com o embedding da sigla isolada.

Estratégia: combinar retrieval denso (embedding) com BM25 (recuperação por termos exatos) usando Reciprocal Rank Fusion (RRF):

```
score_rrf(chunk) = α × (1 / rank_bm25) + (1 - α) × (1 / rank_dense)
```

Valor inicial sugerido: α = 0.3 (privilegia semântica, mas BM25 garante cobertura de siglas e números de documento). Ajustar α com base nas métricas do conjunto de avaliação.

---

## 7. Ciclo de Vida do Índice e Atualização Documental

Ausência de ciclo de re-indexação significa que, sem intervenção manual, o vector store serve conteúdo cada vez mais desatualizado com confiança total do modelo. Esta seção define o processo mínimo de atualização.

### O problema no contexto NovaTech

A PROC-043 (Frete de Cargas Perigosas) está explicitamente "em processo de revisão pelo Compliance e pode sofrer alterações" — conforme o próprio documento-fonte. O SharePoint pode ter uma nova versão amanhã. O PROC-042-v1 e v2 coexistem "sem hierarquia formal" no SharePoint. Uma resposta errada sobre carga perigosa tem consequências operacionais e potencialmente legais para a NovaTech.

### Estratégia de atualização por fonte

| Fonte | Trigger de atualização | Frequência |
|-------|----------------------|------------|
| SharePoint (PDFs e Excel) | Webhook em evento de modificação de arquivo | Tempo real (com delay de 15 min para batching) |
| Confluence Wiki | Polling via API em campo `lastModified` por espaço | Diária |
| FAQ-Atendimento | Revisão manual obrigatória | Mensal |

### Processo de re-indexação

1. Detectar documento modificado (via webhook ou polling).
2. Reprocessar o documento completo: extração → chunking → geração de embeddings.
3. Para cada chunk gerado, calcular `chunk_id` (SHA-256).
4. Comparar com chunks existentes do mesmo documento no vector store:
   - Hash idêntico: manter vetor existente, sem custo de API.
   - Hash diferente (conteúdo alterado): deletar vetor antigo, inserir novo com `data_indexacao` atualizada.
   - Chunk ausente no novo processamento (seção removida): deletar vetor.
5. Registrar log de atualização com timestamp, `documento_origem` e lista de `chunk_id` modificados.

### Tratamento especial: coexistência PROC-042 v1 e v2

O PROC-042-v1 não deve ser removido do índice — ele ainda se aplica a chamados abertos antes de 01/12/2023. Manter ambas as versões com `apenas_chamados_legados: true` nos chunks v1. O system prompt instrui o modelo a perguntar a data de abertura do chamado antes de aplicar multiplicadores quando o contexto da consulta for ambíguo quanto ao período.

---

## 8. Riscos e Mitigações

### 8.1 Ausência de mecanismo de abstain — risco de alucinação confiante

**Risco:** Quando o retrieval retorna chunks de baixa similaridade (pergunta fora do escopo ou mal formulada), o LLM ainda gera uma resposta plausível e confiante. No domínio logístico, uma resposta inventada sobre prazo de devolução ou classificação ANTT pode gerar atendimento incorreto com consequências contratuais.

**Mitigação:**
- Definir threshold mínimo de similaridade cossenoidal: se `max(score_retrieval) < 0.70`, o pipeline não envia os chunks ao modelo.
- Neste caso, o modelo recebe instrução de abstain no system prompt: *"Não encontrei informação confiável na base documental. Consulte [documento mais próximo: {titulo}] ou contate a equipe responsável."*
- Logar todas as consultas que ativam o abstain — são sinais de lacunas na base ou de tipos de pergunta não cobertas, insumos para expansão do corpus.
- O threshold de 0.70 é ponto de partida; calibrar com base no conjunto de avaliação (Seção 6).

### 8.2 Consultas ambíguas sem estratégia de clarificação

**Risco:** "O que fazer com carga especial?" pode significar frete especial (PROC-042), carga perigosa (POL-001 §3.2) ou carga refrigerada. Sem tratamento, o sistema recupera o chunk mais popular semanticamente, que pode não ser o correto para o contexto do atendente.

**Mitigação:**
- Detectar ambiguidade por divergência de fontes: se os top-3 chunks recuperados pertencem a documentos com intenções distintas (ex: PROC-042 e POL-001 com score similar), acionar fluxo de clarificação antes de responder.
- Regra de implementação: se a diferença de score entre o 1º e 2º chunk for menor que 0.05 e os documentos de origem forem diferentes, o assistente pergunta: *"Você está perguntando sobre frete especial (carga pesada, PROC-042) ou sobre procedimento de carga perigosa (POL-001)?"*
- Incluir exemplos de clarificação no system prompt via few-shot para garantir comportamento consistente.

### 8.3 Multi-hop reasoning: consultas que exigem múltiplos documentos

**Risco:** Perguntas como "Qual o custo total de uma devolução de 600 kg de cliente Gold, origem Norte?" exigem combinar PROC-042-v2 (multiplicador 1.8), POL-001 §3.5 (custo do frete reverso é do cliente em caso de desistência) e SLA-2024 (tier Gold). Um pipeline de 5-10 chunks pode recuperar os documentos certos, mas o modelo precisa de instrução explícita para combinar as informações corretamente sem inventar etapas.

**Mitigação:**
- No system prompt, incluir instrução de raciocínio em cadeia: *"Se a resposta exigir informações de múltiplos documentos, cite cada fonte separadamente antes de combinar os valores no cálculo final. Não calcule valores sem citar explicitamente as origens."*
- Para consultas com termos indicativos de cálculo composto ("total", "custo completo", "calcular", "soma"), aumentar o retrieval para 12–15 chunks e priorizar diversidade de fonte (garantir que chunks de documentos distintos sejam incluídos).
- Longo prazo: avaliar decomposição de query em sub-queries sequenciais com retrieval independente por sub-query.

### 8.4 Controle de acesso: conteúdo restrito indexado sem distinção

**Risco:** O Confluence tem permissões por espaço e página. Uma indexação sem distinção inclui conteúdo restrito a RH, Diretoria ou Jurídico. O RAG poderia retornar a um atendente informações que ele não está autorizado a ver.

**Mitigação:**
- Durante a exportação do Confluence, consultar a API de permissões por página (`GET /rest/api/content/{id}/restriction`) e armazenar os grupos autorizados no metadado `permissoes_grupos`.
- No momento do retrieval, aplicar filtro pré-busca: `where: permissoes_grupos contains usuario.grupo_atual`. Apenas chunks autorizados entram no pool de candidatos.
- Documentar quais espaços do Confluence são elegíveis para indexação — obter aprovação formal da Diretoria antes de incluir espaços com conteúdo sensível (ex: espaços de RH ou Jurídico).

### 8.5 Ausência de estimativa de custo operacional

**Risco:** Sem estimativa de custo, a decisão de make-vs-buy e a escolha do modelo de inferência não têm base financeira. Projetos de IA que "parecem baratos" frequentemente surpreendem com custos de inferência em escala.

**Estimativa de referência (premissas a validar com a equipe):**

| Item | Premissa | Estimativa |
|------|----------|------------|
| Embedding — indexação inicial | 11M tokens × $0,02/1M (text-embedding-3-small) | ~$0,22 |
| Embedding — re-indexações mensais (~5% da base) | 550k tokens/mês | ~$0,01/mês |
| Inferência (Claude Sonnet) | 50 consultas/dia × (4k system prompt + 10 chunks × 600t + 1k pergunta) = ~45k tokens entrada/dia | ~$2,50/dia ≈ $75/mês |
| OCR (Azure Document Intelligence) — 120 docs escaneados | 120 docs × 10 páginas × $0,01/página | ~$12 único |
| **Total estimado — primeiro mês** | | **~$88** |

Esses valores são baixos dado o escopo, mas escalam linearmente com volume de consultas. Validar premissa de 50 consultas/dia com o time de atendimento antes do dimensionamento final.

### 8.6 LGPD e PII em documentos corporativos

**Risco:** Documentos internos podem conter CPF, CNPJ, endereços de motoristas, dados de clientes ou informações contratuais sensíveis. Indexar sem tratamento e expor via retrieval viola a LGPD (Lei 13.709/2018) e representa risco legal para a NovaTech.

**Mitigação:**
- Implementar etapa de PII detection antes da indexação: usar `presidio-analyzer` (Microsoft, open source) para detectar CPF, CNPJ, e-mail, telefone e nomes próprios em contexto sensível.
- PII detectado: substituir por placeholder estruturado antes de gerar o embedding (ex: `[CPF_REDACTED]`, `[NOME_MOTORISTA]`). O placeholder preserva o contexto sintático sem expor o dado.
- Documentar a política de tratamento de PII e obter validação do DPO (Data Protection Officer) da NovaTech antes do go-live.

### 8.7 Período de transição PROC-042 não modelado

**Risco:** O PROC-042-v2 especifica que chamados abertos **antes** de 01/12/2023 devem usar multiplicadores da v1. O filtro por `data_vigencia` na query não resolve isso — seria necessário saber a data de abertura do chamado específico. Sem esse dado, o pipeline sempre aplica a v2, respondendo incorretamente para chamados legados ainda em processamento.

**Mitigação:**
- Indexar PROC-042-v1 com metadado `apenas_chamados_legados: true` (chunks excluídos do retrieval padrão).
- No system prompt: *"Para consultas sobre chamados abertos antes de 01/12/2023, use os multiplicadores do PROC-042-v1 (Norte = 1.6). Para chamados novos (a partir de 01/12/2023), use PROC-042-v2 (Norte = 1.8)."*
- Incluir exemplo few-shot no system prompt treinando o assistente a perguntar a data de abertura do chamado antes de calcular frete em situações de transição explícita ("o chamado foi aberto em novembro de 2023...").

---

## 9. Histórico de Revisões

| Versão | Data | Autor | Descrição |
|--------|------|-------|-----------|
| v1 | 2026-06-05 | Rafael Souza | Versão inicial: análise de 4 tipos de fonte, estimativa de tokens (~3,8M), estratégia de chunking, orçamento de contexto com referência GPT-4o 128k. |
| v2 | 2026-06-05 | Rafael Souza | Revisão crítica completa. Correção de numeração de seções. Adição de FAQ-Atendimento como quinta fonte. Estimativas de tokens revisadas (~11,4M central). Modelo de referência atualizado para Claude Sonnet 200k. System prompt recalibrado para ~4k tokens. Estratégia de OCR refinada com detecção por razão texto/área e score por região. Dependência `confluence2md` substituída por parsing próprio. Chunk ID com SHA-256 e deduplicação. Três seções novas: Avaliação de Qualidade de Retrieval (§6), Ciclo de Vida do Índice (§7) e Riscos e Mitigações (§8) com 7 riscos cobertos: abstain threshold, ambiguidade, multi-hop reasoning, controle de acesso, custo operacional, LGPD/PII e período de transição PROC-042. |

---

## 10. Conclusão

Esta análise demonstra que um pipeline RAG é tecnicamente viável para a base documental da NovaTech. A revisão v2 amplia o escopo de atenção de "como extrair e indexar" para "como garantir que o sistema produza respostas corretas ao longo do tempo". As recomendações principais, em ordem de prioridade de execução:

1. **Investir no pré-processamento antes de qualquer indexação.** A qualidade do retrieval depende diretamente da qualidade do texto extraído. PDFs com tabelas complexas (inclusive tabelas renderizadas como gráfico), documentos escaneados e o FAQ informal têm cada um um vetor de falha distinto. O pré-processamento não é etapa opcional — é o fundamento do sistema.

2. **Adotar chunking semântico com metadados de versão, vigência, confiabilidade e controle de acesso.** O domínio NovaTech tem versões concorrentes de procedimentos, documentos informais e conteúdo com restrição de acesso. Os metadados são o mecanismo que permite ao retrieval distinguir o que deve ser retornado para quem e em qual contexto — incluindo a separação entre chamados legados (PROC-042-v1) e novos (PROC-042-v2).

3. **Implementar mecanismo de abstain por threshold de similaridade.** Um sistema que inventa respostas confiantes para perguntas fora do escopo é operacionalmente mais perigoso do que um sistema que diz "não sei". O threshold inicial de 0.70 deve ser calibrado com o conjunto de avaliação antes do go-live.

4. **Construir o conjunto de avaliação (ground truth) antes do go-live.** Sem pares (pergunta, `chunk_id_correto`), não há como medir se o sistema funciona. O conjunto inicial de 30–50 pares deve cobrir os cenários críticos: multiplicadores PROC-042, regras POL-001 para carga perigosa, SLAs por tier, e o período de transição.

5. **Definir o ciclo de vida do índice desde o início.** Re-indexação não é funcionalidade de "fase 2" — é requisito operacional. A PROC-043 está em revisão agora. O pipeline precisa saber o que fazer quando ela for publicada: detectar a mudança, reprocessar os chunks afetados e remover os vetores desatualizados.
