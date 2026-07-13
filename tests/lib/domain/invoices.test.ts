import { describe, expect, it } from 'vitest';

import { utcDate } from '@/lib/domain/dates';
import {
  closingDateFor,
  dueDateFor,
  invoiceCycleFor,
} from '@/lib/domain/invoices';

describe('closingDateFor', () => {
  it('uses the closing day when the month has it', () => {
    expect(closingDateFor(2026, 7, 25)).toEqual(utcDate(2026, 7, 25));
  });

  it('clamps closing day 31 to short months', () => {
    expect(closingDateFor(2026, 2, 31)).toEqual(utcDate(2026, 2, 28));
    expect(closingDateFor(2028, 2, 31)).toEqual(utcDate(2028, 2, 29)); // leap
    expect(closingDateFor(2026, 4, 31)).toEqual(utcDate(2026, 4, 30));
  });
});

describe('invoiceCycleFor', () => {
  it('purchase on or before the closing day stays in the month', () => {
    const cycle = invoiceCycleFor(utcDate(2026, 7, 25), 25, 5);
    expect(cycle.referenceMonth).toBe('2026-07');
    expect(cycle.closingDate).toEqual(utcDate(2026, 7, 25));
  });

  it('purchase AFTER the closing day rolls to the next invoice', () => {
    const cycle = invoiceCycleFor(utcDate(2026, 7, 26), 25, 5);
    expect(cycle.referenceMonth).toBe('2026-08');
    expect(cycle.closingDate).toEqual(utcDate(2026, 8, 25));
  });

  it('February with closing day 30: effective closing is the last day', () => {
    // Feb 28 2026 = effective closing → still February's invoice.
    expect(invoiceCycleFor(utcDate(2026, 2, 28), 30, 10).referenceMonth).toBe(
      '2026-02',
    );
    // Anything in March up to the 30th belongs to March.
    expect(invoiceCycleFor(utcDate(2026, 3, 1), 30, 10).referenceMonth).toBe(
      '2026-03',
    );
  });

  it('rolls across the year boundary', () => {
    const cycle = invoiceCycleFor(utcDate(2026, 12, 28), 25, 5);
    expect(cycle.referenceMonth).toBe('2027-01');
    expect(cycle.closingDate).toEqual(utcDate(2027, 1, 25));
    expect(cycle.dueDate).toEqual(utcDate(2027, 2, 5));
  });

  it('closing day 31 in January: Jan 31 closes January, Feb 1 opens February', () => {
    expect(invoiceCycleFor(utcDate(2026, 1, 31), 31, 10).referenceMonth).toBe(
      '2026-01',
    );
    expect(invoiceCycleFor(utcDate(2026, 2, 1), 31, 10).referenceMonth).toBe(
      '2026-02',
    );
  });
});

describe('dueDateFor', () => {
  it('due day after closing day lands in the same month', () => {
    expect(dueDateFor(utcDate(2026, 7, 25), 30)).toEqual(utcDate(2026, 7, 30));
  });

  it('due day before/equal closing day lands in the next month', () => {
    expect(dueDateFor(utcDate(2026, 7, 25), 5)).toEqual(utcDate(2026, 8, 5));
    expect(dueDateFor(utcDate(2026, 7, 25), 25)).toEqual(utcDate(2026, 8, 25));
  });

  it('due day 31 clamps in short target months', () => {
    // Closing Jan 28, due day 31 → Jan 31 (same month, after closing).
    expect(dueDateFor(utcDate(2026, 1, 28), 31)).toEqual(utcDate(2026, 1, 31));
    // Closing Feb 20, due day 25 → Feb 25; closing Feb 25, due 31 → Feb 28.
    expect(dueDateFor(utcDate(2026, 2, 25), 31)).toEqual(utcDate(2026, 2, 28));
  });
});
