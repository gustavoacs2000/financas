import { describe, expect, it } from 'vitest';

import { calendarToday, monthStart, shiftMonthKey } from '@/lib/domain/dates';

describe('shiftMonthKey', () => {
  it('moves within the same year', () => {
    expect(shiftMonthKey('2026-07', 1)).toBe('2026-08');
    expect(shiftMonthKey('2026-07', -1)).toBe('2026-06');
  });

  it('crosses year boundaries in both directions', () => {
    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01');
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12');
    expect(shiftMonthKey('2026-07', 18)).toBe('2028-01');
    expect(shiftMonthKey('2026-07', -19)).toBe('2024-12');
  });

  it('is a no-op for zero months', () => {
    expect(shiftMonthKey('2026-02', 0)).toBe('2026-02');
  });
});

describe('monthStart', () => {
  it('returns the first day of the month at UTC midnight', () => {
    expect(monthStart('2026-07').toISOString()).toBe(
      '2026-07-01T00:00:00.000Z',
    );
  });
});

describe('calendarToday', () => {
  it('uses the calendar day of the given timezone', () => {
    // 02:00 UTC on the 13th is still 23:00 on the 12th in São Paulo (UTC-3).
    const now = new Date('2026-07-13T02:00:00.000Z');
    expect(calendarToday('America/Sao_Paulo', now).toISOString()).toBe(
      '2026-07-12T00:00:00.000Z',
    );
    expect(calendarToday('UTC', now).toISOString()).toBe(
      '2026-07-13T00:00:00.000Z',
    );
  });
});
