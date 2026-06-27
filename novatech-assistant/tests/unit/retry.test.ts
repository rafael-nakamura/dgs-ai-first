import { afterEach, describe, expect, it, vi } from 'vitest';

import { ContextBudgetError, UpstreamError, ValidationError } from '@/shared/errors';
import { logger } from '@/shared/logger';
import { withRetry } from '@/shared/retry';

describe('withRetry', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('returns successfully on the first attempt', async () => {
    const fn = vi.fn().mockResolvedValue('ok');
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);

    await expect(withRetry(fn)).resolves.toBe('ok');

    expect(fn).toHaveBeenCalledTimes(1);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('retries once after transient failure and succeeds on second attempt', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const fn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new UpstreamError('temporary failure'))
      .mockResolvedValueOnce('ok');
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);

    const promise = withRetry(fn, { maxAttempts: 3, baseDelayMs: 10, maxDelayMs: 100 });

    await vi.runAllTimersAsync();
    await expect(promise).resolves.toBe('ok');

    expect(fn).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.objectContaining({ attempt: 1, maxAttempts: 3, delayMs: 10 }),
      'Transient error, retrying upstream call'
    );
  });

  it('throws after exhausting all retry attempts', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const upstreamError = new UpstreamError('still failing');
    const fn = vi.fn<() => Promise<string>>().mockRejectedValue(upstreamError);
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);

    const promise = withRetry(fn, { maxAttempts: 3, baseDelayMs: 10, maxDelayMs: 100 });

    await vi.runAllTimersAsync();
    await expect(promise).rejects.toBe(upstreamError);

    expect(fn).toHaveBeenCalledTimes(3);
    expect(warnSpy).toHaveBeenCalledTimes(2);
  });

  it('does not retry on ValidationError', async () => {
    const validationError = new ValidationError('bad request');
    const fn = vi.fn<() => Promise<string>>().mockRejectedValue(validationError);
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);

    await expect(withRetry(fn)).rejects.toBe(validationError);

    expect(fn).toHaveBeenCalledTimes(1);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('does not retry on ContextBudgetError', async () => {
    const budgetError = new ContextBudgetError('prompt too large');
    const fn = vi.fn<() => Promise<string>>().mockRejectedValue(budgetError);
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);

    await expect(withRetry(fn)).rejects.toBe(budgetError);

    expect(fn).toHaveBeenCalledTimes(1);
    expect(warnSpy).not.toHaveBeenCalled();
  });
});
