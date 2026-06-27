import { z } from 'zod';
import type { HttpRequest } from '@azure/functions';
import { ValidationError } from '@/shared/errors';

const feedbackSchema = z.object({
  queryId: z.string().uuid(),
  isCorrect: z.boolean(),
  comment: z.string().max(500).optional(),
});

export async function validateRequest(req: HttpRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ValidationError('Request body must be valid JSON');
  }

  const result = feedbackSchema.safeParse(body);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0].message);
  }
  return result.data;
}
