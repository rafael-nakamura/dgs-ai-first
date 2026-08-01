import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { HttpRequest, InvocationContext } from '@azure/functions';
import { ValidationError } from '@/shared/errors';

const { validateRequestMock, itemsCreateMock, getFeedbackContainerMock } = vi.hoisted(() => {
  const itemsCreateMock = vi.fn();
  return {
    validateRequestMock: vi.fn(),
    itemsCreateMock,
    getFeedbackContainerMock: vi.fn().mockReturnValue({ items: { create: itemsCreateMock } }),
  };
});

vi.mock('@/functions/feedback/validator', () => ({
  validateRequest: validateRequestMock,
}));

vi.mock('@/shared/cosmos-client', () => ({
  getFeedbackContainer: getFeedbackContainerMock,
}));

vi.mock('@azure/functions', () => ({
  app: { http: vi.fn() },
}));

import { feedbackHandler } from '@/functions/feedback/handler';

const fakeRequest = {} as HttpRequest;
const fakeContext = { invocationId: 'test-invocation-id' } as InvocationContext;

describe('feedbackHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('persists valid feedback and returns 201 with { id, recorded: true }', async () => {
    validateRequestMock.mockResolvedValue({
      queryId: '11111111-1111-1111-1111-111111111111',
      isCorrect: true,
      comment: 'Resposta útil',
    });
    itemsCreateMock.mockResolvedValue({});

    const result = await feedbackHandler(fakeRequest, fakeContext);

    expect(result.status).toBe(201);
    expect(result.jsonBody).toMatchObject({ recorded: true });
    expect(typeof (result.jsonBody as { id: string }).id).toBe('string');
    expect(itemsCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        queryId: '11111111-1111-1111-1111-111111111111',
        isCorrect: true,
        comment: 'Resposta útil',
      })
    );
  });

  it('returns 400 when validation fails', async () => {
    validateRequestMock.mockRejectedValue(new ValidationError('queryId must be a valid UUID'));

    const result = await feedbackHandler(fakeRequest, fakeContext);

    expect(result.status).toBe(400);
    expect(result.jsonBody).toEqual({ error: 'queryId must be a valid UUID' });
    expect(itemsCreateMock).not.toHaveBeenCalled();
  });

  it('returns 502 when Cosmos DB persistence fails', async () => {
    validateRequestMock.mockResolvedValue({
      queryId: '11111111-1111-1111-1111-111111111111',
      isCorrect: false,
    });
    itemsCreateMock.mockRejectedValue(new Error('ECONNREFUSED'));

    const result = await feedbackHandler(fakeRequest, fakeContext);

    expect(result.status).toBe(502);
    expect(result.jsonBody).toEqual({ error: 'Erro ao registrar feedback' });
  });
});
