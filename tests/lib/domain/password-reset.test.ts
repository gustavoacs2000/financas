import { describe, expect, it } from 'vitest';

import {
  RESET_CODE_MAX_ATTEMPTS,
  RESET_CODE_TTL_MS,
  generateResetCode,
  hashResetCode,
  resetCodeMatches,
  resetCodeStatus,
} from '@/lib/domain/password-reset';

describe('generateResetCode', () => {
  it('always produces 6 digits (zero-padded)', () => {
    for (let i = 0; i < 200; i++) {
      expect(generateResetCode()).toMatch(/^\d{6}$/);
    }
  });
});

describe('hashResetCode / resetCodeMatches', () => {
  it('matches the original code', () => {
    const code = generateResetCode();
    expect(resetCodeMatches(code, hashResetCode(code))).toBe(true);
  });

  it('rejects a different code', () => {
    expect(resetCodeMatches('123456', hashResetCode('654321'))).toBe(false);
  });

  it('is deterministic', () => {
    expect(hashResetCode('000042')).toBe(hashResetCode('000042'));
  });
});

describe('resetCodeStatus', () => {
  const now = new Date('2026-07-12T12:00:00Z');
  const fresh = {
    expiresAt: new Date(now.getTime() + RESET_CODE_TTL_MS),
    attempts: 0,
    consumedAt: null,
  };

  it('fresh code is ok', () => {
    expect(resetCodeStatus(fresh, now)).toBe('ok');
  });

  it('expired code', () => {
    const past = new Date(now.getTime() - 1);
    expect(resetCodeStatus({ ...fresh, expiresAt: past }, now)).toBe('expired');
  });

  it('code valid exactly at the expiry instant', () => {
    expect(resetCodeStatus({ ...fresh, expiresAt: now }, now)).toBe('ok');
  });

  it('consumed code', () => {
    expect(resetCodeStatus({ ...fresh, consumedAt: now }, now)).toBe(
      'consumed',
    );
  });

  it('blocked after max attempts', () => {
    expect(
      resetCodeStatus({ ...fresh, attempts: RESET_CODE_MAX_ATTEMPTS }, now),
    ).toBe('blocked');
    expect(
      resetCodeStatus({ ...fresh, attempts: RESET_CODE_MAX_ATTEMPTS - 1 }, now),
    ).toBe('ok');
  });

  it('consumed wins over expired', () => {
    const past = new Date(now.getTime() - 1);
    expect(
      resetCodeStatus({ ...fresh, expiresAt: past, consumedAt: past }, now),
    ).toBe('consumed');
  });
});
