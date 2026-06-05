# Avaliação — Exercício 1.1

**Programa:** Trilha de Certificação AI First — DGS / DB1 Global Software  
**Exercício:** 1.1 — Análise de Viabilidade Técnica com Fundamentos de LLM e Engenharia de Contexto  
**Papel:** Desenvolvedor  
**Autor:** Rafael Souza  
**Data da avaliação:** 2026-06-05  
**Versão avaliada:** v2  

---

## Pontuação por Dimensão

| Dimensão | Score (1–3) | Justificativa resumida |
|----------|-------------|------------------------|
| D1 — Domínio Conceitual | 3 | Conceitos corretos, específicos ao domínio NovaTech e com nuance: tokenizador cl100k para português, coexistência de versões PROC-042 com datas de chamado, lost-in-the-middle traduzido em regra de posicionamento concreta. |
| D2 — Uso de Ferramentas | 3 | Ciclo gerar → avaliar → iterar visível e verificável. Histórico documenta 9 achados técnicos, 5 estimativas corrigidas, 7 riscos novos. Diferenças v1→v2 são substanciais (total de tokens de 3,8M para 11,4M; system prompt de 2k para 4k; modelo de referência alterado). |
| D3 — Qualidade do Entregável | 3 | Completo, correto e específico ao NovaTech. Metadados como `apenas_chamados_legados` e `confiabilidade: informal` só fazem sentido neste domínio. Plano de avaliação (Precision@5, Recall@5, MRR, ground truth de 30–50 pares) é diretamente acionável. |
| D4 — Pensamento Crítico | 3 | Identifica erros não-óbvios: falso negativo de OCR por threshold de caracteres em documento com cabeçalho textual e corpo escaneado; confiança média do Tesseract mascarando campos numéricos críticos; `confluence2md` com <5 commits em 2 anos como risco operacional; `data_vigencia` insuficiente para resolver transição PROC-042 sem data de abertura do chamado. |
| D5 — Aplicabilidade ao Projeto | 3 | Referencia dados específicos do domínio: multiplicador Norte 1.8 (PROC-042-v2) vs 1.6 (v1), ramal 4500 para carga perigosa, tiers Gold/Silver/Standard (ausência de Platinum), data de vigência 01/12/2023. Estimativa de custo operacional usa premissa de 50 consultas/dia chegando a $88/primeiro mês. |

**Score final (média):** **3,0 / 3,0**

---

## Classificação

**Aprovado com distinção** (faixa 2,5–3,0)

---

## Regras de Corte Verificadas

| Regra | Status |
|-------|--------|
| Exercício "humano primeiro" sem análise própria | Não aplicável a este exercício |
| Armadilha intencional não identificada | N/A — Ex. 1.1 não tem armadilha listada |
| Iteração pedida mas v1 ≈ v2 (mudanças cosméticas) | Não aplicada — mudanças são substanciais e verificáveis |
| Evidência de uso de ferramenta ausente | Não aplicada — histórico de iteração presente com achados documentados |

---

## Destaques Positivos

- **Quinta fonte identificada de forma independente:** O FAQ-Atendimento não estava nos inputs do exercício e foi identificado como risco crítico durante a revisão — demonstra pensamento proativo além do enunciado.
- **Estimativa com intervalo de confiança:** A v2 apresenta estimativa conservadora / central / alta (4M–23M tokens) em vez de um número único, reconhecendo a incerteza e explicitando a ação necessária (amostragem antes de confirmar em produção).
- **Riscos de domínio específicos:** Coexistência PROC-042 v1/v2, LGPD/PII e controle de acesso do Confluence são riscos que só aparecem com leitura atenta dos documentos NovaTech — não são riscos genéricos de RAG.
- **Retrieval híbrido BM25 + denso:** Identificação proativa de que busca puramente semântica falha em termos exatos ("PROC-042", "CT-e", "ramal 4500") e proposta de RRF com α = 0.3 inicial.

---

## Ponto de Atenção (sem impacto no score)

O prompt enviado ao Claude para revisão foi informal (sem role explícita de especialista em RAG, sem lista estruturada de objetivos). O resultado final foi equivalente ao que um prompt estruturado produziria, mas o hábito de prompts estruturados reduz risco de resposta genérica em iterações futuras. O histórico de iteração foi atualizado para registrar ambas as versões do prompt.

---

## Referências

- Rubrica base: `.claude/skills/cenario-1-avaliacao/cenario-1-avaliacao-foundation.md`
- Critérios específicos do papel: `.claude/skills/cenario-1-avaliacao/cenario-1-avaliacao-desenvolvedor.md`
- Entregável avaliado: `exercicio-1.1-analise-viabilidade.md` (v2)
- Histórico de iteração: `exercicio-1.1-historico-iteracao.md`
