"""
prompt_builder.py — Monta prompt completo (system + chunks + pergunta) para colar no Claude.ai.

Uso:
    python prompt_builder.py "Qual o prazo de devolução para carga perigosa?"

O output é impresso no stdout. Copie e cole em uma nova conversa no Claude.ai.
"""

import argparse
import sys

from search import search

# ---------------------------------------------------------------------------
# System prompt
# ---------------------------------------------------------------------------

SYSTEM_PROMPT = """Você é o assistente de atendimento da NovaTech, empresa de logística.

## Regras obrigatórias
1. Responda APENAS com base nos documentos fornecidos abaixo.
2. SEMPRE cite a fonte no formato: (Fonte: NOME-DOC, seção X.X)
3. Se a informação não estiver nos documentos, responda: "Não encontrei essa informação nos documentos disponíveis. Sugiro escalar para o supervisor."
4. NUNCA invente prazos, valores ou procedimentos.
5. Responda em português formal.

## Prioridade de versões
Quando houver documentos contraditórios, use SEMPRE o mais recente. Para PROC-042, use obrigatoriamente a versão v2 (vigente a partir de 01/12/2023).

## Verificação de exceções
Para qualquer pergunta sobre devolução: PRIMEIRO verifique as EXCEÇÕES (seção 3.2 do POL-001) antes de mencionar o prazo geral. Cargas perigosas (classes 1-6 ANTT) NÃO são elegíveis para devolução padrão — encaminhar ao ramal 4500 (Gestão de Riscos).

## Formato de resposta
- Resposta direta ao que foi perguntado
- Citação da fonte entre parênteses
- Se houver limitações ou exceções relevantes, mencioná-las
"""

# ---------------------------------------------------------------------------
# Montagem do prompt
# ---------------------------------------------------------------------------

def build_prompt(query: str, n_results: int = 5) -> str:
    """
    Monta o prompt completo:
        [SYSTEM PROMPT]
        ---
        DOCUMENTOS DISPONÍVEIS PARA ESTA CONSULTA:
        [chunks recuperados]
        ---
        PERGUNTA DO ATENDENTE:
        [query]
    """
    results = search(query, n_results=n_results)

    if not results:
        print("AVISO: nenhum chunk recuperado. Verifique se o ingest.py foi executado.", file=sys.stderr)
        return ""

    # Monta bloco de documentos
    docs_block_lines = []
    for r in results:
        version_str = f" (versão: {r['version']})" if r["version"] not in ("", "current") else ""
        header = f"--- Fonte: {r['source']}, seção {r['section']}{version_str} ---"
        docs_block_lines.append(header)
        docs_block_lines.append(r["text"])
        docs_block_lines.append("")  # linha em branco entre chunks

    docs_block = "\n".join(docs_block_lines).strip()

    prompt = (
        f"{SYSTEM_PROMPT}\n"
        "---\n"
        "DOCUMENTOS DISPONÍVEIS PARA ESTA CONSULTA:\n\n"
        f"{docs_block}\n\n"
        "---\n"
        "PERGUNTA DO ATENDENTE:\n"
        f"{query}\n"
    )

    return prompt


def main():
    parser = argparse.ArgumentParser(
        description="Monta prompt RAG completo para colar no Claude.ai."
    )
    parser.add_argument("query", help="Pergunta do atendente")
    parser.add_argument(
        "--n",
        type=int,
        default=5,
        help="Número de chunks a recuperar (padrão: 5)",
    )
    args = parser.parse_args()

    prompt = build_prompt(args.query, n_results=args.n)

    if prompt:
        print(prompt)


if __name__ == "__main__":
    main()
