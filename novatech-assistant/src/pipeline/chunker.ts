// Divide texto em chunks com overlap para ingestão no AI Search
// Estratégia: chunks de ~1500 tokens com overlap de 150 tokens

export interface Chunk {
  id: string;
  documentId: string;
  content: string;
  chunkIndex: number;
  sourceDocument: string;
  section: string;
}

export function chunkText(_content: string, _documentId: string): Chunk[] {
  // TODO: implementar chunking com overlap
  throw new Error('Not implemented');
}
