import { z } from 'zod';
import type { HttpRequest } from '@azure/functions';
import { ValidationError } from '@/shared/errors';

const queryRequestSchema = z.object({
  question: z.string().min(1).max(1000),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      })
    )
    .max(6)
    .optional(),
});

export async function validateRequest(req: HttpRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ValidationError('Request body must be valid JSON');
  }

  const result = queryRequestSchema.safeParse(body);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0].message);
  }
  return result.data;
}
