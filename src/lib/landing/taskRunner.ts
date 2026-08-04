export interface LandingTaskRunnerOptions {
  maxConcurrent: number;
  backoffBaseMs: number;
  maxRetries?: number;
}

export class RateLimitError extends Error {
  public constructor(message = 'Rate limited') {
    super(message);
    this.name = 'RateLimitError';
  }
}

export function isRateLimitError(error: unknown): boolean {
  if (error instanceof RateLimitError) {
    return true;
  }
  if (isRecord(error) && typeof error.status === 'number' && error.status === 429) {
    return true;
  }
  if (error instanceof Error && error.message.includes('429')) {
    return true;
  }
  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

type QueueEntry<T> = {
  fn: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
};

/**
 * Bounded-concurrency runner with exponential backoff on throttled responses (FR-028).
 */
export class LandingTaskRunner {
  private readonly maxConcurrent: number;
  private readonly backoffBaseMs: number;
  private readonly maxRetries: number;
  private readonly queue: QueueEntry<unknown>[] = [];
  private activeCount = 0;
  private cancelled = false;

  public constructor(options: LandingTaskRunnerOptions) {
    this.maxConcurrent = options.maxConcurrent;
    this.backoffBaseMs = options.backoffBaseMs;
    this.maxRetries = options.maxRetries ?? 5;
  }

  public cancel(): void {
    this.cancelled = true;
    this.queue.length = 0;
  }

  public schedule<T>(fn: () => Promise<T>): Promise<T> {
    if (this.cancelled) {
      return Promise.reject(new Error('Task runner cancelled'));
    }

    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        fn: fn as () => Promise<unknown>,
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      this.pump();
    });
  }

  private pump(): void {
    while (!this.cancelled && this.activeCount < this.maxConcurrent && this.queue.length > 0) {
      const entry = this.queue.shift();
      if (!entry) {
        return;
      }
      this.activeCount += 1;
      this.runWithRetry(entry.fn)
        .then(entry.resolve)
        .catch(entry.reject)
        .finally(() => {
          this.activeCount -= 1;
          this.pump();
        });
    }
  }

  private async runWithRetry<T>(fn: () => Promise<T>): Promise<T> {
    let attempt = 0;
    while (true) {
      if (this.cancelled) {
        throw new Error('Task runner cancelled');
      }
      try {
        return await fn();
      } catch (error) {
        if (!isRateLimitError(error) || attempt >= this.maxRetries) {
          throw error;
        }
        const delay = this.backoffBaseMs * 2 ** attempt;
        attempt += 1;
        await sleep(delay);
      }
    }
  }
}
