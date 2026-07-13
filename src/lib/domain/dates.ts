/**
 * Pure calendar helpers. Calendar dates are represented as Date objects at
 * UTC midnight (the storage convention) and month numbers are 1-12.
 */

export function utcDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

export function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month = last day of `month`.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** UTC calendar parts of a stored date. */
export function dateParts(date: Date): {
  year: number;
  month: number;
  day: number;
} {
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

/** Budget/invoice month key, e.g. "2026-07". */
export function monthKey(date: Date): string {
  const { year, month } = dateParts(date);
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * Adds calendar months keeping a day-of-month anchor: the result lands on
 * `anchorDay` clamped to the target month's length (Jan 31 → Feb 28 →
 * Mar 31, never drifting to the 28th forever).
 */
export function addMonthsAnchored(
  date: Date,
  months: number,
  anchorDay: number,
): Date {
  const { year, month } = dateParts(date);
  // Normalize month arithmetic through a zero-based index.
  const index = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(index / 12);
  const targetMonth = (index % 12) + 1;
  const day = Math.min(anchorDay, daysInMonth(targetYear, targetMonth));
  return utcDate(targetYear, targetMonth, day);
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}
