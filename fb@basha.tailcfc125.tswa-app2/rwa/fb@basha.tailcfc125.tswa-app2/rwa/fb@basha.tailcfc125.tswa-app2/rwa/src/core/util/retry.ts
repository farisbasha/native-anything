import { sleep } from './exec.js';

export interface RetryOptions {
  attempts: number;
  /** Wait before attempt n+1 is `backoffMs * n`. */
  backoffMs: number;
  /** Called after a failed attempt that will be retried. */
  onRetry?: (attempt: number, error: Error) => void;
  /** Injectable for tests. */
  wait?: (ms: number) => Promise<void>;
}

/** Runs `fn` up to `attempts` times with linear backoff; the last error is thrown with the attempt count. */
export async function withRetries<T>(fn: (attempt: number) => Promise<T>, o: RetryOptions): Promise<T> {
  const wait = o.wait ?? sleep;
  let last: Error = new Error('no attempt made');
  for (let attempt = 1; attempt <= o.attempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (e) {
      last = e instanceof Error ? e : new Error(String(e));
      if (attempt < o.attempts) {
        o.onRetry?.(attempt, last);
        await wait(o.backoffMs * attempt);
      }
    }
  }
  throw new Error(`${last.message} (after ${o.attempts} attempts)`);
}
