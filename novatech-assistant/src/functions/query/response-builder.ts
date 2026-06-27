import type { HttpResponseInit } from '@azure/functions';
import type { QueryResponse } from '@/shared/types';
import { ValidationError, UpstreamError, ContextBudgetError, NotFoundError } from '@/shared/errors';

export function buildResponse(data: QueryResponse): HttpResponseInit {
  return { status: 200, jsonBody: data };
}

export function buildErrorResponse(err: unknown): HttpResponseInit {
  if (err instanceof ValidationError) {
    return { status: 400, jsonBody: { error: err.message } };
  }
  if (err instanceof NotFoundError) {
    return { status: 404, jsonBody: { error: 'Nenhuma informação encontrada para esta pergunta' } };
  }
  if (err instanceof ContextBudgetError) {
    return { status: 422, jsonBody: { error: err.message } };
  }
  if (err instanceof UpstreamError) {
    return { status: 502, jsonBody: { error: 'Serviço temporariamente indisponível' } };
  }
  return { status: 500, jsonBody: { error: 'Erro interno' } };
}
