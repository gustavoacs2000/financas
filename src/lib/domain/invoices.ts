import {
  addMonthsAnchored,
  dateParts,
  daysInMonth,
  monthKey,
  utcDate,
} from '@/lib/domain/dates';

/**
 * Credit-card invoice cycles (domain rule 6): a purchase attaches to the
 * invoice of its cycle based on the card's closing day — strictly AFTER the
 * (effective) closing day it rolls to the next invoice. Closing days 29-31
 * clamp to the last day of short months.
 */

export interface InvoiceCycle {
  /** Invoice month key, e.g. "2026-07". */
  referenceMonth: string;
  closingDate: Date;
  dueDate: Date;
}

/** The effective closing date of the invoice for a given month. */
export function closingDateFor(
  year: number,
  month: number,
  closingDay: number,
): Date {
  return utcDate(year, month, Math.min(closingDay, daysInMonth(year, month)));
}

/**
 * The cycle a purchase belongs to. The invoice with referenceMonth M closes
 * on closingDay of M; purchases after that date fall in M+1.
 */
export function invoiceCycleFor(
  purchaseDate: Date,
  closingDay: number,
  dueDay: number,
): InvoiceCycle {
  const { year, month } = dateParts(purchaseDate);
  let closingDate = closingDateFor(year, month, closingDay);
  if (purchaseDate.getTime() > closingDate.getTime()) {
    closingDate = addMonthsAnchored(closingDate, 1, closingDay);
  }
  return {
    referenceMonth: monthKey(closingDate),
    closingDate,
    dueDate: dueDateFor(closingDate, dueDay),
  };
}

/**
 * Due date: the first occurrence of `dueDay` strictly after the closing
 * date (same month when dueDay > closing, otherwise next month).
 */
export function dueDateFor(closingDate: Date, dueDay: number): Date {
  const { year, month } = dateParts(closingDate);
  const sameMonth = utcDate(
    year,
    month,
    Math.min(dueDay, daysInMonth(year, month)),
  );
  if (sameMonth.getTime() > closingDate.getTime()) return sameMonth;
  return addMonthsAnchored(sameMonth, 1, dueDay);
}
