import { generateEmbedding } from '@/services/completion';
import type { Chunk } from './chunker';

export interface EmbeddedChunk extends Chunk {
  contentVector: number[];
}

export async function embedChunks(chunks: Chunk[]): Promise<EmbeddedChunk[]> {
  const embedded: EmbeddedChunk[] = [];
  for (const chunk of chunks) {
    const contentVector = await generateEmbedding(chunk.content);
    embedded.push({ ...chunk, contentVector });
  }
  return embedded;
}
