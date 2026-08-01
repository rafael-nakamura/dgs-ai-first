import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('@/shared/config', () => ({
  config: {
    COSMOS_ENDPOINT: 'https://example.documents.azure.com:443/',
    COSMOS_KEY: 'fake-key',
    COSMOS_DATABASE_NAME: 'novatech',
    COSMOS_FEEDBACK_CONTAINER: 'feedbacks',
  },
}));

const containerMock = { id: 'feedbacks' };
const databaseMock = vi.fn().mockReturnValue({ container: vi.fn().mockReturnValue(containerMock) });
const cosmosClientCtor = vi.fn().mockImplementation(() => ({ database: databaseMock }));

vi.mock('@azure/cosmos', () => ({
  CosmosClient: cosmosClientCtor,
}));

describe('cosmos-client', () => {
  beforeEach(() => {
    vi.resetModules();
    cosmosClientCtor.mockClear();
    databaseMock.mockClear();
  });

  it('builds the CosmosClient from config', async () => {
    await import('@/shared/cosmos-client');

    expect(cosmosClientCtor).toHaveBeenCalledWith({
      endpoint: 'https://example.documents.azure.com:443/',
      key: 'fake-key',
    });
  });

  it('getFeedbackContainer resolves the configured database and container', async () => {
    const { getFeedbackContainer } = await import('@/shared/cosmos-client');

    const container = getFeedbackContainer();

    expect(databaseMock).toHaveBeenCalledWith('novatech');
    expect(container).toBe(containerMock);
  });

  it('getFeedbackContainer memoizes the container across calls (lazy singleton)', async () => {
    const { getFeedbackContainer } = await import('@/shared/cosmos-client');

    const first = getFeedbackContainer();
    const second = getFeedbackContainer();

    expect(first).toBe(second);
    expect(databaseMock).toHaveBeenCalledTimes(1);
  });
});
