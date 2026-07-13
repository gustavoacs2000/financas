import { addDays, addMonthsAnchored, dateParts } from '@/lib/domain/dates';

/**
 * Recurring transactions ("fixas"): the stored `nextRunDate` walks forward
 * as occurrences are materialized. MONTHLY/YEARLY keep a day-of-month
 * anchor so "every 31st" survives February without drifting.
 */

export type Frequency = 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface RecurrenceRule {
  frequency: Frequency;
  /** Every N weeks/months/years. */
  interval: number;
  /** Day-of-month anchor; defaults to the current date's day. */
  anchorDay?: number | null;
}

/** The occurrence that follows `date` under the rule. */
export function nextOccurrence(date: Date, rule: RecurrenceRule): Date {
  const interval = Math.max(1, rule.interval);
  const anchorDay = rule.anchorDay ?? dateParts(date).day;
  switch (rule.frequency) {
    case 'WEEKLY':
      return addDays(date, 7 * interval);
    case 'MONTHLY':
      return addMonthsAnchored(date, interval, anchorDay);
    case 'YEARLY':
      // 12-month steps with the same anchor: Feb 29 clamps to Feb 28
      // off-leap-years and returns to the 29th when possible.
      return addMonthsAnchored(date, 12 * interval, anchorDay);
  }
}

/**
 * All occurrences due up to `until` (inclusive), starting at `nextRunDate`
 * and respecting an optional `endDate`. Returns the dates to materialize
 * plus the recurrence's new nextRunDate. Capped to avoid runaway loops on
 * corrupted data.
 */
export function occurrencesUntil(
  nextRunDate: Date,
  until: Date,
  rule: RecurrenceRule,
  endDate?: Date | null,
  cap = 120,
): { occurrences: Date[]; nextRunDate: Date } {
  const occurrences: Date[] = [];
  let cursor = nextRunDate;
  while (
    cursor.getTime() <= until.getTime() &&
    (!endDate || cursor.getTime() <= endDate.getTime()) &&
    occurrences.length < cap
  ) {
    occurrences.push(cursor);
    cursor = nextOccurrence(cursor, rule);
  }
  return { occurrences, nextRunDate: cursor };
}
