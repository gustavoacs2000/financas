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

/** Shifts a "YYYY-MM" month key by `months` (negative goes back). */
export function shiftMonthKey(month: string, months: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return monthKey(addMonthsAnchored(utcDate(year, monthNumber, 1), months, 1));
}

/** First day of the "YYYY-MM" month as a stored calendar date (UTC midnight). */
export function monthStart(month: string): Date {
  return new Date(`${month}-01T00:00:00.000Z`);
}

/** Calendar "today" in a timezone, at UTC midnight (domain rule 8). */
export function calendarToday(timezone: string, now: Date = new Date()): Date {
  const day = now.toLocaleDateString('en-CA', { timeZone: timezone });
  return new Date(`${day}T00:00:00.000Z`);
}
