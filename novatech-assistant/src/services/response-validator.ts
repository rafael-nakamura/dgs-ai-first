import { z } from 'zod';
import type { QueryResponse } from '@/shared/types';
import { ValidationError } from '@/shared/errors';

const responseSchema = z.object({
  answer: z.string().min(1),
  source_document: z.string().min(1),
  confidence: z.enum(['high', 'medium', 'low']),
  warning: z.string().nullable(),
});

export function validateResponse(raw: string): QueryResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ValidationError('LLM returned non-JSON response');
  }

  const result = responseSchema.safeParse(parsed);
  if (!result.success) {
    throw new ValidationError(`Invalid response schema: ${result.error.issues[0].message}`);
  }

  return result.data;
}
