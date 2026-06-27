import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';

async function handler(_req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> {
  return {
    status: 200,
    jsonBody: { status: 'ok', service: 'novatech-assistant', timestamp: new Date().toISOString() },
  };
}

app.http('health', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'health',
  handler,
});
