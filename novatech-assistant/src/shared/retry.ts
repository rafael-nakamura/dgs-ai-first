import { ContextBudgetError, UpstreamError, ValidationError } from '@/shared/errors';
import { logger } from '@/shared/logger';

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
}

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_BASE_DELAY_MS = 200;
const DEFAULT_MAX_DELAY_MS = 2000;
const MAX_JITTER_MS = 100;

const sleep = async (delayMs: number): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, delayMs));
};

const isRetriableError = (error: unknown): boolean => {
  if (error instanceof ValidationError || error instanceof ContextBudgetError) {
    return false;
  }

  if (error instanceof UpstreamError) {
    const upstream = error.upstreamStatusCode;
    return upstream === undefined || upstream >= 500 || upstream === 429;
  }

  const statusCode =
    typeof error === 'object' && error !== null && 'statusCode' in error
      ? (error as { statusCode?: unknown }).statusCode
      : undefined;

  return statusCode === 429 || statusCode === 502 || statusCode === 503;
};

const calculateDelay = (attempt: number, baseDelayMs: number, maxDelayMs: number): number => {
  const exponentialDelay = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
  const jitter = Math.floor(Math.random() * (MAX_JITTER_MS + 1));
  return exponentialDelay + jitter;
};

export const withRetry = async <T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> => {
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
  const maxDelayMs = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;

  if (maxAttempts < 1) {
    throw new Error(`maxAttempts must be >= 1, got ${maxAttempts}`);
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const shouldRetry = isRetriableError(error) && attempt < maxAttempts;

      if (!shouldRetry) {
        throw error;
      }

      const delayMs = calculateDelay(attempt, baseDelayMs, maxDelayMs);
      logger.warn(
        {
          attempt,
          maxAttempts,
          delayMs,
          error: {
            name: (error as Error)?.name,
            message: (error as Error)?.message,
            statusCode: (error as { statusCode?: number })?.statusCode,
          },
        },
        'Transient error, retrying upstream call'
      );
      await sleep(delayMs);
    }
  }

  // Unreachable: loop always returns or rethrows on the last attempt.
  // This satisfies the TypeScript control-flow checker for the maxAttempts=0
  // path, which is now guarded above.
  /* istanbul ignore next */
  throw new Error('Unexpected: retry loop exited without returning or throwing');
};
