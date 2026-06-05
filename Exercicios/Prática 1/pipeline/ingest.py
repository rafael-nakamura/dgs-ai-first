"""
ingest.py — Ingestão dos documentos NovaTech no ChromaDB.

Uso:
    python ingest.py

Lê os 5 arquivos markdown de ../, divide em chunks semânticos por seção
(## e ###), limita a 600 tokens por chunk e popula a collection "novatech_docs"
no ChromaDB persistido em ./chroma_db/.
"""

import os
import re
import sys

import chromadb
from sentence_transformers import SentenceTransformer

# ---------------------------------------------------------------------------
# Configuração dos documentos fonte
# ---------------------------------------------------------------------------

DOCS = {
    "POL-001-politica-devolucao": {
        "path": "../POL-001-politica-devolucao.md",
        "version": "current",
        "document_type": "policy",
    },
    "PROC-042-frete-especial-v1": {
        "path": "../PROC-042-frete-especial-v1.md",
        "version": "v1",
        "document_type": "procedure",
    },
    "PROC-042-v2-frete-especial-revisado": {
        "path": "../PROC-042-v2-frete-especial-revisado.md",
        "version": "v2",
        "document_type": "procedure",
    },
    "SLA-2024-tabela-sla-clientes": {
        "path": "../SLA-2024-tabela-sla-clientes.md",
        "version": "current",
        "document_type": "sla",
    },
    "FAQ-atendimento": {
        "path": "../FAQ-atendimento.md",
        "version": "current",
        "document_type": "faq",
    },
}

COLLECTION_NAME = "novatech_docs"
CHROMA_PATH = "./chroma_db"
EMBEDDING_MODEL = "all-MiniLM-L6-v2"
MAX_TOKENS = 600


# ---------------------------------------------------------------------------
# Funções de processamento
# ---------------------------------------------------------------------------

def load_markdown_file(path: str) -> str:
    """Lê um arquivo markdown e retorna o conteúdo como string."""
    abs_path = os.path.join(os.path.dirname(__file__), path)
    with open(abs_path, "r", encoding="utf-8") as f:
        return f.read()


def split_by_sections(text: str, doc_key: str, doc_config: dict) -> list:
    """
    Divide o texto em chunks por seção semântica.

    Faz split nas linhas que começam com ## ou ### (headers markdown).
    Preserva tabelas intactas dentro de cada seção.

    Retorna lista de dicts com:
        - text: conteúdo do chunk
        - metadata: {source, section, version, document_type}
    """
    chunks = []
    lines = text.split("\n")

    current_section_title = "Introdução"
    current_lines = []

    def flush_section(title: str, body_lines: list):
        body = "\n".join(body_lines).strip()
        if not body:
            return
        chunks.append({
            "text": f"### {title}\n\n{body}" if not body.startswith("#") else body,
            "metadata": {
                "source": doc_key,
                "section": title,
                "version": doc_config["version"],
                "document_type": doc_config["document_type"],
            },
        })

    for line in lines:
        # Detecta headers ## ou ###
        header_match = re.match(r"^(#{2,3})\s+(.+)", line)
        if header_match:
            # Salva seção anterior
            flush_section(current_section_title, current_lines)
            current_section_title = header_match.group(2).strip()
            current_lines = []
        else:
            current_lines.append(line)

    # Salva última seção
    flush_section(current_section_title, current_lines)

    return chunks


def estimate_tokens(text: str) -> int:
    """Estima o número de tokens como palavras * 1.3."""
    return int(len(text.split()) * 1.3)


def split_preserving_tables(text: str) -> list:
    """
    Divide texto em parágrafos (\n\n) preservando blocos de tabela intactos.

    Linhas de tabela começam com '|'. Um bloco de tabela é a sequência
    contígua de linhas começando com '|'. O bloco inteiro é tratado como
    um parágrafo atômico (não é dividido mesmo que supere o limite).
    """
    paragraphs = []
    current_para_lines = []
    in_table = False

    for line in text.split("\n"):
        is_table_line = line.strip().startswith("|")

        if is_table_line:
            if not in_table and current_para_lines:
                # Finaliza parágrafo de texto antes da tabela
                para = "\n".join(current_para_lines).strip()
                if para:
                    paragraphs.append(para)
                current_para_lines = []
            in_table = True
            current_para_lines.append(line)
        else:
            if in_table and not is_table_line:
                # Finaliza bloco de tabela
                para = "\n".join(current_para_lines).strip()
                if para:
                    paragraphs.append(para)
                current_para_lines = []
                in_table = False

            if line == "":
                # Linha em branco: finaliza parágrafo atual
                para = "\n".join(current_para_lines).strip()
                if para:
                    paragraphs.append(para)
                current_para_lines = []
            else:
                current_para_lines.append(line)

    # Flush final
    if current_para_lines:
        para = "\n".join(current_para_lines).strip()
        if para:
            paragraphs.append(para)

    return paragraphs


def chunk_large_sections(chunks: list, max_tokens: int = MAX_TOKENS) -> list:
    """
    Divide chunks maiores que max_tokens em sub-chunks por parágrafo.

    Preserva blocos de tabela como unidade atômica — uma tabela não é
    dividida mesmo que supere o limite de tokens.

    Adiciona metadado has_table=True quando o chunk contém tabela markdown.
    """
    result = []

    for chunk in chunks:
        text = chunk["text"]
        meta = chunk["metadata"]

        if estimate_tokens(text) <= max_tokens:
            has_table = "|" in text and "---" in text
            result.append({
                "text": text,
                "metadata": {**meta, "has_table": has_table},
            })
            continue

        # Seção grande: divide em parágrafos preservando tabelas
        paragraphs = split_preserving_tables(text)

        if not paragraphs:
            result.append({"text": text, "metadata": {**meta, "has_table": False}})
            continue

        # Agrupa parágrafos até o limite de tokens
        current_paras = []
        current_tokens = 0
        sub_index = 0

        for para in paragraphs:
            para_tokens = estimate_tokens(para)

            # Um parágrafo sozinho maior que max_tokens (ex: tabela grande):
            # adiciona como chunk atômico
            if not current_paras and para_tokens > max_tokens:
                has_table = "|" in para and "---" in para
                result.append({
                    "text": para,
                    "metadata": {
                        **meta,
                        "section": f"{meta['section']} (parte {sub_index + 1})",
                        "has_table": has_table,
                    },
                })
                sub_index += 1
                continue

            if current_tokens + para_tokens > max_tokens and current_paras:
                # Flush do grupo atual
                combined = "\n\n".join(current_paras)
                has_table = "|" in combined and "---" in combined
                result.append({
                    "text": combined,
                    "metadata": {
                        **meta,
                        "section": f"{meta['section']} (parte {sub_index + 1})",
                        "has_table": has_table,
                    },
                })
                sub_index += 1
                current_paras = []
                current_tokens = 0

            current_paras.append(para)
            current_tokens += para_tokens

        # Flush final
        if current_paras:
            combined = "\n\n".join(current_paras)
            has_table = "|" in combined and "---" in combined
            section_label = (
                f"{meta['section']} (parte {sub_index + 1})"
                if sub_index > 0
                else meta["section"]
            )
            result.append({
                "text": combined,
                "metadata": {
                    **meta,
                    "section": section_label,
                    "has_table": has_table,
                },
            })

    return result


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    print("=" * 60)
    print("NovaTech RAG — Ingestão de Documentos")
    print("=" * 60)

    # 1. Carregar modelo de embeddings
    print(f"\n[1/4] Carregando modelo de embeddings: {EMBEDDING_MODEL}")
    model = SentenceTransformer(EMBEDDING_MODEL)
    print("      Modelo carregado.")

    # 2. Processar documentos
    print("\n[2/4] Lendo e processando documentos...")
    all_chunks = []

    for doc_key, doc_config in DOCS.items():
        path = doc_config["path"]
        print(f"      - {doc_key}")
        try:
            text = load_markdown_file(path)
        except FileNotFoundError:
            print(f"        ERRO: arquivo não encontrado: {path}")
            sys.exit(1)

        sections = split_by_sections(text, doc_key, doc_config)
        chunks = chunk_large_sections(sections, MAX_TOKENS)
        print(f"        {len(sections)} secoes -> {len(chunks)} chunks")
        all_chunks.extend(chunks)

    print(f"\n      Total: {len(all_chunks)} chunks")

    # 3. Gerar embeddings
    print("\n[3/4] Gerando embeddings...")
    texts = [c["text"] for c in all_chunks]
    embeddings = model.encode(texts, show_progress_bar=True).tolist()
    print(f"      {len(embeddings)} embeddings gerados.")

    # 4. Persistir no ChromaDB
    print(f"\n[4/4] Persistindo no ChromaDB ({CHROMA_PATH})...")
    client = chromadb.PersistentClient(path=CHROMA_PATH)

    # Deletar e recriar collection para reingestão limpa
    existing = [c.name for c in client.list_collections()]
    if COLLECTION_NAME in existing:
        print(f"      Collection '{COLLECTION_NAME}' existente — deletando para reingestão limpa.")
        client.delete_collection(COLLECTION_NAME)

    collection = client.create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )

    # Preparar dados para inserção em lote
    ids = []
    metas = []
    docs_texts = []
    embeds = []

    for i, (chunk, embedding) in enumerate(zip(all_chunks, embeddings)):
        # ChromaDB exige que metadados sejam str, int, float ou bool
        meta = {k: str(v) if not isinstance(v, (str, int, float, bool)) else v
                for k, v in chunk["metadata"].items()}
        ids.append(f"{chunk['metadata']['source']}_chunk_{i}")
        metas.append(meta)
        docs_texts.append(chunk["text"])
        embeds.append(embedding)

    # Inserir em lote (ChromaDB tem limite de ~5000 por chamada)
    BATCH_SIZE = 500
    for start in range(0, len(ids), BATCH_SIZE):
        end = start + BATCH_SIZE
        collection.add(
            ids=ids[start:end],
            embeddings=embeds[start:end],
            documents=docs_texts[start:end],
            metadatas=metas[start:end],
        )
        print(f"      Inseridos chunks {start + 1}–{min(end, len(ids))} de {len(ids)}")

    print("\n[OK] Ingestão concluída com sucesso!")
    print(f"     Collection: {COLLECTION_NAME}")
    print(f"     Total de chunks: {len(ids)}")
    print(f"     Banco persistido em: {os.path.abspath(CHROMA_PATH)}")
    print("\nPróximo passo: python search.py \"sua pergunta\"")


if __name__ == "__main__":
    main()
