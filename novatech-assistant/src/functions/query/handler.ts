import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { validateRequest } from './validator';
import { buildResponse, buildErrorResponse } from './response-builder';
import { logger } from '@/shared/logger';
import { QueryService } from '@/services/query-service';

async function handler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  const log = logger.child({ invocationId: ctx.invocationId });
  const startTime = Date.now();
  log.info({ url: req.url }, 'Query request received');

  try {
    const body = await validateRequest(req);
    log.info({ questionLength: body.question.length }, 'Request validated');

    const result = await QueryService.query(body);

    const durationMs = Date.now() - startTime;
    log.info({ durationMs, status: 200 }, 'Query completed');

    return buildResponse(result);
  } catch (err) {
    const durationMs = Date.now() - startTime;
    log.error({ err, durationMs }, 'Query request failed');
    return buildErrorResponse(err);
  }
}

app.http('query', {
  methods: ['POST'],
  authLevel: 'function',
  route: 'query',
  handler,
});
