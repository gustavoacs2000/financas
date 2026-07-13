import { describe, expect, it } from 'vitest';

import { utcDate } from '@/lib/domain/dates';
import { nextOccurrence, occurrencesUntil } from '@/lib/domain/recurrence';

describe('nextOccurrence', () => {
  it('weekly adds 7 days per interval', () => {
    expect(
      nextOccurrence(utcDate(2026, 7, 12), {
        frequency: 'WEEKLY',
        interval: 1,
      }),
    ).toEqual(utcDate(2026, 7, 19));
    expect(
      nextOccurrence(utcDate(2026, 7, 12), {
        frequency: 'WEEKLY',
        interval: 2,
      }),
    ).toEqual(utcDate(2026, 7, 26));
  });

  it('weekly crosses month and year boundaries', () => {
    expect(
      nextOccurrence(utcDate(2026, 12, 29), {
        frequency: 'WEEKLY',
        interval: 1,
      }),
    ).toEqual(utcDate(2027, 1, 5));
  });

  it('monthly keeps the anchor day through February', () => {
    const rule = { frequency: 'MONTHLY', interval: 1, anchorDay: 31 } as const;
    expect(nextOccurrence(utcDate(2026, 1, 31), rule)).toEqual(
      utcDate(2026, 2, 28),
    );
    // From the clamped Feb date, the anchor brings March back to the 31st.
    expect(nextOccurrence(utcDate(2026, 2, 28), rule)).toEqual(
      utcDate(2026, 3, 31),
    );
  });

  it('monthly without explicit anchor falls back to the current day', () => {
    expect(
      nextOccurrence(utcDate(2026, 5, 10), {
        frequency: 'MONTHLY',
        interval: 1,
      }),
    ).toEqual(utcDate(2026, 6, 10));
  });

  it('monthly with interval 3 (quarterly)', () => {
    expect(
      nextOccurrence(utcDate(2026, 11, 30), {
        frequency: 'MONTHLY',
        interval: 3,
        anchorDay: 30,
      }),
    ).toEqual(utcDate(2027, 2, 28));
  });

  it('yearly on Feb 29 clamps off-leap and returns on leap years', () => {
    const rule = { frequency: 'YEARLY', interval: 1, anchorDay: 29 } as const;
    expect(nextOccurrence(utcDate(2028, 2, 29), rule)).toEqual(
      utcDate(2029, 2, 28),
    );
    expect(nextOccurrence(utcDate(2031, 2, 28), rule)).toEqual(
      utcDate(2032, 2, 29),
    );
  });
});

describe('occurrencesUntil', () => {
  it('materializes everything due up to the target date (inclusive)', () => {
    const { occurrences, nextRunDate } = occurrencesUntil(
      utcDate(2026, 5, 1),
      utcDate(2026, 7, 12),
      { frequency: 'MONTHLY', interval: 1, anchorDay: 1 },
    );
    expect(occurrences).toEqual([
      utcDate(2026, 5, 1),
      utcDate(2026, 6, 1),
      utcDate(2026, 7, 1),
    ]);
    expect(nextRunDate).toEqual(utcDate(2026, 8, 1));
  });

  it('returns nothing when nextRunDate is in the future', () => {
    const { occurrences, nextRunDate } = occurrencesUntil(
      utcDate(2026, 8, 1),
      utcDate(2026, 7, 12),
      { frequency: 'MONTHLY', interval: 1 },
    );
    expect(occurrences).toEqual([]);
    expect(nextRunDate).toEqual(utcDate(2026, 8, 1));
  });

  it('stops at endDate', () => {
    const { occurrences } = occurrencesUntil(
      utcDate(2026, 5, 1),
      utcDate(2026, 12, 31),
      { frequency: 'MONTHLY', interval: 1, anchorDay: 1 },
      utcDate(2026, 6, 30),
    );
    expect(occurrences).toEqual([utcDate(2026, 5, 1), utcDate(2026, 6, 1)]);
  });

  it('weekly catch-up after a long absence', () => {
    const { occurrences } = occurrencesUntil(
      utcDate(2026, 6, 1),
      utcDate(2026, 6, 30),
      { frequency: 'WEEKLY', interval: 1 },
    );
    expect(occurrences).toHaveLength(5);
    expect(occurrences[4]).toEqual(utcDate(2026, 6, 29));
  });

  it('caps runaway loops', () => {
    const { occurrences } = occurrencesUntil(
      utcDate(2000, 1, 1),
      utcDate(2030, 1, 1),
      { frequency: 'WEEKLY', interval: 1 },
      null,
      10,
    );
    expect(occurrences).toHaveLength(10);
  });

  it('anchor day 31 walks Jan→Feb→Mar correctly during catch-up', () => {
    const { occurrences } = occurrencesUntil(
      utcDate(2026, 1, 31),
      utcDate(2026, 4, 30),
      { frequency: 'MONTHLY', interval: 1, anchorDay: 31 },
    );
    expect(occurrences).toEqual([
      utcDate(2026, 1, 31),
      utcDate(2026, 2, 28),
      utcDate(2026, 3, 31),
      utcDate(2026, 4, 30),
    ]);
  });
});
