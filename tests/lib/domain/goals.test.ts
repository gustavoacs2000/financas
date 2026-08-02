import { describe, expect, it } from 'vitest';

import { projectGoal } from '@/lib/domain/goals';

const date = (value: string) => new Date(`${value}T00:00:00.000Z`);

describe('projectGoal', () => {
  it('calculates progress and a three-calendar-month pace', () => {
    const result = projectGoal(
      120_000,
      [
        { amountCents: 10_000, date: date('2026-03-15') },
        { amountCents: 15_000, date: date('2026-04-15') },
        { amountCents: 20_000, date: date('2026-05-15') },
        { amountCents: 15_000, date: date('2026-06-10') },
      ],
      date('2026-06-20'),
    );

    expect(result.contributedCents).toBe(60_000);
    expect(result.remainingCents).toBe(60_000);
    expect(result.progressPercent).toBe(50);
    // Apr + May + Jun = 50,000 / 3, rounded to integer cents.
    expect(result.averageMonthlyCents).toBe(16_667);
    expect(result.projectedDate).toEqual(date('2026-10-20'));
  });

  it('counts empty months as zero and ignores future contributions', () => {
    const result = projectGoal(
      90_000,
      [
        { amountCents: 30_000, date: date('2026-01-10') },
        { amountCents: 30_000, date: date('2026-05-01') },
        { amountCents: 90_000, date: date('2026-07-01') },
      ],
      date('2026-06-30'),
    );

    expect(result.contributedCents).toBe(60_000);
    expect(result.averageMonthlyCents).toBe(10_000);
    expect(result.projectedDate).toEqual(date('2026-09-30'));
  });

  it('has no projection without a recent contribution pace', () => {
    const result = projectGoal(
      100_000,
      [{ amountCents: 20_000, date: date('2025-12-01') }],
      date('2026-06-01'),
    );
    expect(result.averageMonthlyCents).toBe(0);
    expect(result.projectedDate).toBeNull();
  });

  it('caps completed progress and projects completion today', () => {
    const result = projectGoal(
      10_000,
      [{ amountCents: 12_000, date: date('2026-06-01') }],
      date('2026-06-15'),
    );
    expect(result.progressPercent).toBe(100);
    expect(result.remainingCents).toBe(0);
    expect(result.projectedDate).toEqual(date('2026-06-15'));
  });
});
