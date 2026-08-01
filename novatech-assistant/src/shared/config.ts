import { z } from 'zod';

const envSchema = z.object({
  AZURE_OPENAI_ENDPOINT: z.string().url(),
  AZURE_OPENAI_API_KEY: z.string().min(1),
  AZURE_OPENAI_DEPLOYMENT: z.string().default('novatech-gpt4o'),
  AZURE_OPENAI_API_VERSION: z.string().default('2024-02-01'),
  AZURE_SEARCH_ENDPOINT: z.string().url(),
  AZURE_SEARCH_API_KEY: z.string().min(1),
  AZURE_SEARCH_INDEX_NAME: z.string().default('novatech-docs'),
  SEARCH_TOP_K: z.coerce.number().default(5),
  MAX_CONTEXT_TOKENS: z.coerce.number().default(12500),
  COSMOS_ENDPOINT: z.string().url(),
  COSMOS_KEY: z.string().min(1),
  COSMOS_DATABASE_NAME: z.string().default('novatech'),
  COSMOS_FEEDBACK_CONTAINER: z.string().default('feedbacks'),
});

export const config = envSchema.parse(process.env);
