import { describe, expect, it } from 'vitest';

import { utcDate } from '@/lib/domain/dates';
import {
  installmentDates,
  installmentLabel,
  splitInstallments,
} from '@/lib/domain/installments';

describe('splitInstallments', () => {
  it('splits evenly divisible totals', () => {
    expect(splitInstallments(3000, 3)).toEqual([1000, 1000, 1000]);
  });

  it('puts remainder cents on the FIRST installment', () => {
    expect(splitInstallments(1000, 3)).toEqual([334, 333, 333]);
    expect(splitInstallments(100, 6)).toEqual([20, 16, 16, 16, 16, 16]);
  });

  it('sum always equals the total', () => {
    for (const total of [1, 99, 1000, 123457, 999999]) {
      for (const count of [1, 2, 3, 7, 10, 12, 60]) {
        const parts = splitInstallments(total, count);
        expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
        expect(parts).toHaveLength(count);
      }
    }
  });

  it('first installment is never smaller than the others', () => {
    const parts = splitInstallments(1001, 3);
    expect(Math.max(...parts)).toBe(parts[0]);
  });

  it('single installment gets the whole total', () => {
    expect(splitInstallments(555, 1)).toEqual([555]);
  });

  it('rejects invalid input', () => {
    expect(() => splitInstallments(0, 3)).toThrow(RangeError);
    expect(() => splitInstallments(-100, 3)).toThrow(RangeError);
    expect(() => splitInstallments(100, 0)).toThrow(RangeError);
    expect(() => splitInstallments(100, 73)).toThrow(RangeError);
    expect(() => splitInstallments(100.5, 2)).toThrow(RangeError);
  });
});

describe('installmentDates', () => {
  it('advances month by month keeping the day', () => {
    expect(installmentDates(utcDate(2026, 1, 15), 3)).toEqual([
      utcDate(2026, 1, 15),
      utcDate(2026, 2, 15),
      utcDate(2026, 3, 15),
    ]);
  });

  it('clamps day 31 in short months and returns to 31 afterwards', () => {
    expect(installmentDates(utcDate(2026, 1, 31), 4)).toEqual([
      utcDate(2026, 1, 31),
      utcDate(2026, 2, 28), // 2026 is not a leap year
      utcDate(2026, 3, 31),
      utcDate(2026, 4, 30),
    ]);
  });

  it('uses Feb 29 on leap years for day-31 anchors', () => {
    expect(installmentDates(utcDate(2028, 1, 31), 2)[1]).toEqual(
      utcDate(2028, 2, 29),
    );
  });

  it('crosses the year boundary', () => {
    expect(installmentDates(utcDate(2026, 11, 20), 4)).toEqual([
      utcDate(2026, 11, 20),
      utcDate(2026, 12, 20),
      utcDate(2027, 1, 20),
      utcDate(2027, 2, 20),
    ]);
  });

  it('a 10x purchase spans exactly 10 calendar months', () => {
    const dates = installmentDates(utcDate(2026, 7, 12), 10);
    expect(dates).toHaveLength(10);
    expect(dates[9]).toEqual(utcDate(2027, 4, 12));
  });
});

describe('installmentLabel', () => {
  it('formats "(i/N)"', () => {
    expect(installmentLabel('Notebook', 3, 10)).toBe('Notebook (3/10)');
  });
});
