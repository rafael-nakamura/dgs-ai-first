import { SearchClient, AzureKeyCredential } from '@azure/search-documents';
import { config } from '@/shared/config';
import { logger } from '@/shared/logger';
import type { EmbeddedChunk } from './embedder';

const client = new SearchClient(
  config.AZURE_SEARCH_ENDPOINT,
  config.AZURE_SEARCH_INDEX_NAME,
  new AzureKeyCredential(config.AZURE_SEARCH_API_KEY)
);

export async function indexChunks(chunks: EmbeddedChunk[]): Promise<void> {
  const documents = chunks.map((c) => ({ ...c, vigente: true }));
  const result = await client.uploadDocuments(documents);
  logger.info({ succeeded: result.results.filter((r) => r.succeeded).length }, 'Indexing completed');
}
