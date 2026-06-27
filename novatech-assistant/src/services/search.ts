import { SearchClient, AzureKeyCredential } from '@azure/search-documents';
import type { SearchDocument } from '@/shared/types';
import { config } from '@/shared/config';
import { logger } from '@/shared/logger';
import { UpstreamError } from '@/shared/errors';

const client = new SearchClient<SearchDocument>(
  config.AZURE_SEARCH_ENDPOINT,
  config.AZURE_SEARCH_INDEX_NAME,
  new AzureKeyCredential(config.AZURE_SEARCH_API_KEY)
);

export async function searchChunks(query: string, embedding: number[]): Promise<SearchDocument[]> {
  try {
    const results = await client.search(query, {
      vectorSearchOptions: {
        queries: [
          {
            kind: 'vector',
            vector: embedding,
            fields: ['contentVector'],
            kNearestNeighborsCount: config.SEARCH_TOP_K,
          },
        ],
      },
      filter: 'vigente eq true',
      select: ['id', 'content', 'sourceDocument', 'section', 'vigente'],
      top: config.SEARCH_TOP_K,
    });

    const docs: SearchDocument[] = [];
    for await (const result of results.results) {
      docs.push(result.document);
    }

    logger.info({ count: docs.length }, 'Search completed');
    return docs;
  } catch (err) {
    logger.error({ err }, 'Azure AI Search query failed');
    throw new UpstreamError('Azure AI Search unavailable', { cause: err });
  }
}
