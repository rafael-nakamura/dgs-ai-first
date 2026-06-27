import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { validateRequest } from './validator';
import { logger } from '@/shared/logger';
import { ValidationError } from '@/shared/errors';

async function handler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  const log = logger.child({ invocationId: ctx.invocationId });
  log.info('Feedback request received');

  try {
    const body = await validateRequest(req);
    // TODO: persistir feedback no Cosmos DB
    log.info({ queryId: body.queryId, isCorrect: body.isCorrect }, 'Feedback recorded');
    return { status: 201, jsonBody: { id: crypto.randomUUID(), recorded: true } };
  } catch (err) {
    log.error({ err }, 'Feedback request failed');
    if (err instanceof ValidationError) {
      return { status: 400, jsonBody: { error: (err as Error).message } };
    }
    return { status: 500, jsonBody: { error: 'Erro interno' } };
  }
}

app.http('feedback', {
  methods: ['POST'],
  authLevel: 'function',
  route: 'feedback',
  handler,
});
