# Pipeline RAG — NovaTech (Exercício 1.3)

Pipeline de Retrieval-Augmented Generation (RAG) sobre a base de documentos internos da NovaTech.

## Pré-requisitos

- Python 3.8+
- pip

## Instalação

```bash
pip install -r requirements.txt
```

## Uso

### 1. Ingerir documentos (rodar uma vez)

Lê os 5 arquivos markdown de `../`, divide em chunks semânticos, gera embeddings e popula o ChromaDB local.

```bash
python ingest.py
```

O banco de vetores é criado em `./chroma_db/`. Execute novamente para reingestão limpa (a collection é deletada e recriada).

### 2. Buscar chunks relevantes

```bash
# Busca padrão (5 resultados)
python search.py "sua pergunta aqui"

# Especificar número de resultados
python search.py "sua pergunta" --n 3
```

**Exemplos:**

```bash
python search.py "Qual o prazo de devolução para mercadorias normais?"
python search.py "Cargas perigosas podem ser devolvidas?"
python search.py "Qual o SLA para cliente Gold em chamado geral?"
python search.py "Qual o multiplicador de frete para a região Norte?"
python search.py "Qual o prazo adicional para frete especial?"
```

### 3. Montar prompt completo para colar no Claude.ai

```bash
python prompt_builder.py "sua pergunta aqui"
```

O script imprime no stdout o prompt completo (system prompt + chunks recuperados + pergunta). Copie o output e cole em uma nova conversa no Claude.ai.

**Exemplos:**

```bash
python prompt_builder.py "Qual o prazo de devolução para carga perigosa?"
python prompt_builder.py "Qual o multiplicador de frete para a região Norte?"
```

## Estrutura de arquivos

```
pipeline/
├── requirements.txt        # Dependências
├── README.md               # Este arquivo
├── ingest.py               # Script de ingestão no ChromaDB
├── search.py               # Busca semântica + CLI
├── prompt_builder.py       # Monta prompt completo para Claude.ai
└── chroma_db/              # Banco de vetores (criado após ingest.py)
```

## Documentos fonte (em `../`)

| Arquivo | Tipo | Versão |
|---------|------|--------|
| POL-001-politica-devolucao.md | policy | current |
| PROC-042-frete-especial-v1.md | procedure | v1 (desatualizado) |
| PROC-042-v2-frete-especial-revisado.md | procedure | v2 (vigente) |
| SLA-2024-tabela-sla-clientes.md | sla | current |
| FAQ-atendimento.md | faq | current |

## Observações importantes

- Para perguntas sobre frete especial, o sistema retorna chunks de **ambas** as versões do PROC-042. O system prompt instrui o modelo a usar sempre a v2 (vigente a partir de 01/12/2023).
- O FAQ-atendimento é informal e pode conter imprecisões; o system prompt sinaliza isso ao modelo.
- Cargas perigosas (classes 1-6 ANTT) não são elegíveis para devolução padrão — encaminhar ao ramal 4500.
