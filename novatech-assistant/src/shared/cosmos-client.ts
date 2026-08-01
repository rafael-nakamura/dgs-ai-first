import { CosmosClient } from '@azure/cosmos';
import type { Container } from '@azure/cosmos';
import { config } from '@/shared/config';

export const cosmosClient = new CosmosClient({
  endpoint: config.COSMOS_ENDPOINT,
  key: config.COSMOS_KEY,
});

let feedbackContainer: Container | undefined;

export function getFeedbackContainer(): Container {
  if (!feedbackContainer) {
    feedbackContainer = cosmosClient
      .database(config.COSMOS_DATABASE_NAME)
      .container(config.COSMOS_FEEDBACK_CONTAINER);
  }
  return feedbackContainer;
}
