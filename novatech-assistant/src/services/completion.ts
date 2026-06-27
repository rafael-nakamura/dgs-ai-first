import { AzureOpenAI } from 'openai';
import { config } from '@/shared/config';
import { logger } from '@/shared/logger';
import { UpstreamError } from '@/shared/errors';

const openai = new AzureOpenAI({
  endpoint: config.AZURE_OPENAI_ENDPOINT,
  apiKey: config.AZURE_OPENAI_API_KEY,
  apiVersion: config.AZURE_OPENAI_API_VERSION,
});

export async function generateCompletion(prompt: string): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: config.AZURE_OPENAI_DEPLOYMENT,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0,
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0]?.message.content;
    if (!content) throw new UpstreamError('Empty response from OpenAI');

    logger.info({ tokens: response.usage?.total_tokens }, 'Completion generated');
    return content;
  } catch (err) {
    logger.error({ err }, 'Azure OpenAI completion failed');
    throw new UpstreamError('Azure OpenAI unavailable', { cause: err });
  }
}

export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const response = await openai.embeddings.create({
      model: 'text-embedding-ada-002',
      input: text,
    });
    return response.data[0].embedding;
  } catch (err) {
    logger.error({ err }, 'Embedding generation failed');
    throw new UpstreamError('Azure OpenAI embeddings unavailable', { cause: err });
  }
}
