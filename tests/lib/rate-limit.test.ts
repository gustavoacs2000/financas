import { describe, expect, it } from 'vitest';

import { RateLimiter } from '@/lib/rate-limit';

describe('RateLimiter', () => {
  it('allows attempts up to the limit', () => {
    const limiter = new RateLimiter({ max: 3, windowMs: 1000 });
    expect(limiter.consume('a', 0).ok).toBe(true);
    expect(limiter.consume('a', 1).ok).toBe(true);
    expect(limiter.consume('a', 2).ok).toBe(true);
    expect(limiter.consume('a', 3).ok).toBe(false);
  });

  it('reports retryAfterMs when blocked', () => {
    const limiter = new RateLimiter({ max: 1, windowMs: 1000 });
    limiter.consume('a', 0);
    const result = limiter.consume('a', 400);
    expect(result.ok).toBe(false);
    expect(result.retryAfterMs).toBe(600);
  });

  it('slides the window: old attempts expire', () => {
    const limiter = new RateLimiter({ max: 2, windowMs: 1000 });
    limiter.consume('a', 0);
    limiter.consume('a', 500);
    expect(limiter.consume('a', 900).ok).toBe(false);
    // t=1100: attempt at t=0 has expired, one slot free again.
    expect(limiter.consume('a', 1100).ok).toBe(true);
    expect(limiter.consume('a', 1200).ok).toBe(false);
  });

  it('tracks keys independently', () => {
    const limiter = new RateLimiter({ max: 1, windowMs: 1000 });
    expect(limiter.consume('a', 0).ok).toBe(true);
    expect(limiter.consume('b', 0).ok).toBe(true);
    expect(limiter.consume('a', 1).ok).toBe(false);
  });

  it('reset clears a key', () => {
    const limiter = new RateLimiter({ max: 1, windowMs: 1000 });
    limiter.consume('a', 0);
    expect(limiter.consume('a', 1).ok).toBe(false);
    limiter.reset('a');
    expect(limiter.consume('a', 2).ok).toBe(true);
  });

  it('blocked attempts do not extend the window', () => {
    const limiter = new RateLimiter({ max: 1, windowMs: 1000 });
    limiter.consume('a', 0);
    expect(limiter.consume('a', 500).ok).toBe(false);
    expect(limiter.consume('a', 999).ok).toBe(false);
    // First (and only counted) attempt was at t=0, so t=1001 is allowed.
    expect(limiter.consume('a', 1001).ok).toBe(true);
  });
});
