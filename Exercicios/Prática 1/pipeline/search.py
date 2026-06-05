"""
search.py — Busca semântica na collection NovaTech do ChromaDB.

Uso:
    python search.py "Qual o prazo de devolução?"
    python search.py "Qual o SLA para cliente Gold?" --n 3
"""

import argparse
import os
import sys

import chromadb
from sentence_transformers import SentenceTransformer

COLLECTION_NAME = "novatech_docs"
CHROMA_PATH = os.path.join(os.path.dirname(__file__), "chroma_db")
EMBEDDING_MODEL = "all-MiniLM-L6-v2"


def get_collection():
    """Retorna a collection ChromaDB, abortando com mensagem clara se não existir."""
    if not os.path.isdir(CHROMA_PATH):
        print("ERRO: banco de vetores não encontrado.")
        print("Execute primeiro: python ingest.py")
        sys.exit(1)

    client = chromadb.PersistentClient(path=CHROMA_PATH)
    existing = [c.name for c in client.list_collections()]
    if COLLECTION_NAME not in existing:
        print(f"ERRO: collection '{COLLECTION_NAME}' não encontrada.")
        print("Execute primeiro: python ingest.py")
        sys.exit(1)

    return client.get_collection(COLLECTION_NAME)


def search(query: str, n_results: int = 5) -> list:
    """
    Realiza busca semântica por similaridade de cosseno.

    Parâmetros:
        query      — pergunta em linguagem natural
        n_results  — número de chunks a retornar (padrão: 5)

    Retorna lista de dicts com:
        - text:    conteúdo completo do chunk
        - source:  nome base do documento (sem extensão)
        - section: título da seção do chunk
        - version: versão do documento (v1, v2 ou current)
        - document_type: policy | procedure | sla | faq
        - score:   distância de cosseno (menor = mais similar)
        - has_table: se o chunk contém tabela markdown
    """
    model = SentenceTransformer(EMBEDDING_MODEL)
    query_embedding = model.encode([query]).tolist()

    collection = get_collection()
    results = collection.query(
        query_embeddings=query_embedding,
        n_results=n_results,
        include=["documents", "metadatas", "distances"],
    )

    output = []
    documents = results["documents"][0]
    metadatas = results["metadatas"][0]
    distances = results["distances"][0]

    for doc, meta, dist in zip(documents, metadatas, distances):
        output.append({
            "text": doc,
            "source": meta.get("source", ""),
            "section": meta.get("section", ""),
            "version": meta.get("version", ""),
            "document_type": meta.get("document_type", ""),
            "score": round(dist, 4),
            "has_table": meta.get("has_table", False),
        })

    return output


def print_results(results: list, query: str):
    """Formata e imprime os resultados da busca."""
    print(f'\nBusca: "{query}"')
    print(f"Resultados: {len(results)}\n")
    print("-" * 60)

    for i, r in enumerate(results, 1):
        text_preview = r["text"].replace("\n", " ")[:200]
        if len(r["text"]) > 200:
            text_preview += "..."

        table_flag = " [contém tabela]" if str(r["has_table"]).lower() == "true" else ""

        print(f"[{i}] Score: {r['score']}")
        print(f"    Fonte: {r['source']} (versão: {r['version']}, tipo: {r['document_type']}){table_flag}")
        print(f"    Seção: {r['section']}")
        print(f"    Texto: {text_preview}")
        print()


def main():
    parser = argparse.ArgumentParser(
        description="Busca semântica na base de documentos NovaTech."
    )
    parser.add_argument("query", help="Pergunta a ser pesquisada")
    parser.add_argument(
        "--n",
        type=int,
        default=5,
        help="Número de resultados a retornar (padrão: 5)",
    )
    args = parser.parse_args()

    results = search(args.query, n_results=args.n)
    print_results(results, args.query)


if __name__ == "__main__":
    main()
