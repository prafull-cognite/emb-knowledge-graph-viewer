import { afterEach, describe, expect, it, vi } from 'vitest';

import { LandingTaskRunner, RateLimitError } from './taskRunner';

describe('LandingTaskRunner', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should respect the concurrency ceiling', async () => {
    const runner = new LandingTaskRunner({ maxConcurrent: 2, backoffBaseMs: 10 });
    let inFlight = 0;
    let maxInFlight = 0;

    const tasks = Array.from({ length: 6 }, (_, index) =>
      runner.schedule(async () => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 20));
        inFlight -= 1;
        return index;
      }),
    );

    const results = await Promise.all(tasks);
    expect(maxInFlight).toBeLessThanOrEqual(2);
    expect(results).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('should retry throttled responses with increasing delay and succeed', async () => {
    vi.useFakeTimers();
    const runner = new LandingTaskRunner({
      maxConcurrent: 1,
      backoffBaseMs: 100,
      maxRetries: 3,
    });
    let attempts = 0;

    const promise = runner.schedule(async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new RateLimitError();
      }
      return 'ok';
    });

    await vi.runAllTimersAsync();
    await expect(promise).resolves.toBe('ok');
    expect(attempts).toBe(3);
  });

  it('should propagate permanent errors without stalling the queue', async () => {
    const runner = new LandingTaskRunner({ maxConcurrent: 2, backoffBaseMs: 10 });

    await expect(
      runner.schedule(async () => {
        throw new Error('permanent');
      }),
    ).rejects.toThrow('permanent');

    await expect(runner.schedule(async () => 'still-works')).resolves.toBe('still-works');
  });

  it('should reject new work after cancellation', async () => {
    const runner = new LandingTaskRunner({ maxConcurrent: 1, backoffBaseMs: 10 });
    runner.cancel();

    await expect(runner.schedule(async () => 'nope')).rejects.toThrow('cancelled');
  });
});
