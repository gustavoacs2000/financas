/**
 * In-memory sliding-window rate limiter. Suitable for a single-instance
 * self-hosted deploy; swap for a shared store if the app ever scales out.
 */
export interface RateLimiterOptions {
  /** Max attempts allowed inside the window. */
  max: number;
  /** Window size in milliseconds. */
  windowMs: number;
}

export class RateLimiter {
  private attempts = new Map<string, number[]>();

  constructor(private readonly options: RateLimiterOptions) {}

  /** Records an attempt and reports whether it is allowed. */
  consume(
    key: string,
    now: number = Date.now(),
  ): { ok: boolean; retryAfterMs: number } {
    const windowStart = now - this.options.windowMs;
    const recent = (this.attempts.get(key) ?? []).filter(
      (t) => t > windowStart,
    );

    if (recent.length >= this.options.max) {
      this.attempts.set(key, recent);
      return {
        ok: false,
        retryAfterMs: recent[0] + this.options.windowMs - now,
      };
    }

    recent.push(now);
    this.attempts.set(key, recent);
    this.prune(windowStart);
    return { ok: true, retryAfterMs: 0 };
  }

  /** Clears attempts for a key (e.g. after a successful login). */
  reset(key: string): void {
    this.attempts.delete(key);
  }

  /** Drops fully-expired keys so the map never grows unbounded. */
  private prune(windowStart: number): void {
    if (this.attempts.size < 1000) return;
    for (const [key, times] of this.attempts) {
      if (times.every((t) => t <= windowStart)) this.attempts.delete(key);
    }
  }
}

/** Login attempts: 5 per 15 minutes per e-mail+IP. */
export const loginRateLimiter = new RateLimiter({
  max: 5,
  windowMs: 15 * 60 * 1000,
});

/**
 * Sign-ups: 5 per hour per IP, so an open instance cannot be flooded.
 * The browser suite provisions isolated users and explicitly opts into a
 * higher test-only limit through Playwright's web-server environment.
 */
export const registerRateLimiter = new RateLimiter({
  max: process.env.E2E_TEST === '1' ? 100 : 5,
  windowMs: 60 * 60 * 1000,
});

/** Exports: 10 per hour per user — each one reads the user's whole dataset. */
export const exportRateLimiter = new RateLimiter({
  max: 10,
  windowMs: 60 * 60 * 1000,
});
