import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { randomUUID } from 'crypto';
import { validateRequest } from './validator';
import { getFeedbackContainer } from '@/shared/cosmos-client';
import { logger } from '@/shared/logger';
import { withRetry } from '@/shared/retry';
import { ValidationError, UpstreamError } from '@/shared/errors';
import type { FeedbackResponse } from '@/shared/types';

export async function feedbackHandler(
  request: HttpRequest,
  ctx: InvocationContext
): Promise<HttpResponseInit> {
  const log = logger.child({ invocationId: ctx.invocationId });

  try {
    const body = await validateRequest(request);

    const doc = {
      id: randomUUID(),
      queryId: body.queryId,
      isCorrect: body.isCorrect,
      comment: body.comment,
      createdAt: new Date().toISOString(),
    };

    try {
      await withRetry(() => getFeedbackContainer().items.create(doc));
    } catch (err) {
      throw new UpstreamError('Cosmos DB unavailable', undefined, { cause: err });
    }

    log.info({ id: doc.id }, 'Feedback recorded');

    const response: FeedbackResponse = { id: doc.id, recorded: true };
    return { status: 201, jsonBody: response };
  } catch (err) {
    log.error({ err }, 'Feedback request failed');

    if (err instanceof ValidationError) {
      return { status: 400, jsonBody: { error: err.message } };
    }
    return { status: 502, jsonBody: { error: 'Erro ao registrar feedback' } };
  }
}

app.http('feedback', {
  methods: ['POST'],
  authLevel: 'function',
  route: 'feedback',
  handler: feedbackHandler,
});
