# Avaliação — Exercício 1.2 (Desenvolvedor)
**Programa IA First — NovaTech | Prompt Engineering para RAG**
**Data da avaliação:** 2026-06-05

---

## Scores por Dimensão

| Dimensão | Nota |
|---|---|
| D1 — Domínio Conceitual | 3 |
| D2 — Uso de Ferramentas | 3 |
| D3 — Qualidade do Entregável | 3 |
| D4 — Pensamento Crítico | 3 |
| D5 — Aplicabilidade ao Projeto | 3 |
| **Média** | **3.0** |

## Classificação: Aprovado com distinção

---

## D1 — Domínio Conceitual: 3

O entregável demonstra domínio conceitual sólido e específico ao domínio NovaTech:

- **System prompt** estruturado com identidade, guardrails, instrução de uso de chunks e formato de resposta — nada genérico.
- O **mapeamento estático/dinâmico** vai além da categorização básica: identifica "context rot" como risco específico do componente de histórico crescente e propõe mitigação (janela deslizante ou sumarização).
- A **análise da Seção 4** demonstra compreensão do comportamento probabilístico do LLM: "o modelo tende a dar ênfase à regra principal e tratar a exceção como informação secundária" — isso é nuance de LLM, não só engenharia de prompt.
- Identifica que o risco real do PROC-042 v1 vs v2 não é no teste isolado (onde só o Chunk C foi fornecido), mas em produção quando o sistema vetorial recupera ambas as versões simultaneamente.

---

## D2 — Uso de Ferramentas: 3

- Respostas do Claude documentadas com evidência real e marcação de avaliação ([x] Parcial, [x] Correto).
- O ciclo **gerar → avaliar → iterar** é completamente visível: v1 testado → falhas identificadas na Seção 4 → lista de correções → v2 construído → v2 retestado (Seção 3.3.2).
- A diferença entre v1 e v2 é concreta e verificável: não são mudanças cosméticas. Cada correção do v2 rastreia diretamente à falha identificada nos testes v1.
- A segunda iteração foi feita com "documentos completos" (não apenas chunks isolados), expandindo o escopo do teste de forma pertinente.

---

## D3 — Qualidade do Entregável: 3

O entregável é completo, correto e acionável:

| Componente esperado | Presente? |
|---|---|
| System prompt v1 (identidade + regras + formato + instruções chunks) | Sim — robusto |
| Mapeamento estático/dinâmico com estimativa de tokens | Sim — com totais e observação sobre crescimento |
| 3 perguntas testadas com resultados reais documentados | Sim — com avaliação e observações por pergunta |
| Análise crítica das falhas v1 | Sim — Seção 4, por pergunta |
| System prompt v2 com correções rastreáveis | Sim — com changelog |
| Comparação v1 vs v2 | Sim — tabela + conclusões (Seção 7) |

Outro membro do time poderia usar este prompt diretamente em produção sem pedir esclarecimentos.

**Nota menor:** A Seção 6 (template de testes v2) ficou com placeholders não preenchidos. Os resultados v2 foram documentados na Seção 3.3.2, mas a ausência de preenchimento da seção designada é uma inconsistência estrutural menor.

---

## D4 — Pensamento Crítico: 3

**Armadilha obrigatória (P1 — carga perigosa):** Identificada e corretamente classificada como **Parcial**, com análise do mecanismo de falha: o prompt v1 não define precedência de verificação, então o modelo responde pelo padrão mais frequente (prazo de 7 dias) e trata a exceção como nota secundária. O v2 corrigiu com instrução sequencial explícita (verificar elegibilidade **antes** de mencionar qualquer prazo). D4 não cortado.

A análise vai além do óbvio:
- Para P2: identifica que o modelo não alertou sobre **cobertura parcial** — o chunk cobriu apenas o SLA geral, mas o modelo não declarou que incidentes críticos estavam fora do escopo dos chunks.
- Para P3: identifica que o risco não aparece no teste controlado (chunk único), mas emerge em produção com contexto de múltiplas versões simultâneas.
- A Seção 7 sintetiza três princípios de prompt engineering derivados empiricamente da iteração — não é teoria genérica, é aprendizado extraído dos próprios testes.

---

## D5 — Aplicabilidade ao Projeto: 3

O entregável é profundamente conectado ao NovaTech:

- Referencia documentos específicos: POL-001 (seção 3.2), SLA-2024 (seções 2 e 3), PROC-042-v1 e v2
- Cita dados concretos: multiplicadores (1.8, 1.6, 1.3, 1.1, etc.), data de vigência (01/12/2023), ramal 4500 (Gestão de Riscos), tiers (Gold/Silver/Standard), SLAs por tier e por tipo de chamado
- O risco operacional identificado em cada análise (segurança com carga perigosa, SLA de incidente crítico, prejuízo financeiro com multiplicador errado) está ancorado no contexto específico do negócio

---

## Destaques

- A identificação de que o risco do PROC-042 v1/v2 está no **cenário de produção** (múltiplas versões recuperadas pelo vetor) — não no teste controlado — é um insight não-óbvio que demonstra maturidade técnica.
- O análise do comportamento probabilístico do LLM ("tende a seguir o padrão mais frequente") como justificativa para a falha do v1 em P1 está conceitualmente correta e aplicada ao domínio.
- O changelog v1→v2 é rastreável: cada correção do v2 tem origem identificável em uma falha específica dos testes.

## Ponto de atenção (não penalizado)

A Seção 6 (template para testes v2 com chunks isolados) ficou com placeholders `[preencher]`. Os resultados v2 documentados na Seção 3.3.2 cobrem o exercício, mas a inconsistência estrutural pode confundir leitores do documento.