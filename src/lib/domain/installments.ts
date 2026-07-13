import { addMonthsAnchored, dateParts } from '@/lib/domain/dates';

/**
 * Installments: an expense split into N linked transactions, one per month.
 * Remainder cents always go to the FIRST installment (domain rule 5).
 */

export const MAX_INSTALLMENTS = 72;

/** Splits total cents into N parts; sum is always exactly `totalCents`. */
export function splitInstallments(totalCents: number, count: number): number[] {
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0) {
    throw new RangeError(`Invalid installment total: ${totalCents}`);
  }
  if (!Number.isSafeInteger(count) || count < 1 || count > MAX_INSTALLMENTS) {
    throw new RangeError(`Invalid installment count: ${count}`);
  }
  const base = Math.floor(totalCents / count);
  const remainder = totalCents - base * count;
  return Array.from({ length: count }, (_, i) =>
    i === 0 ? base + remainder : base,
  );
}

/**
 * Dates month by month from the first installment's date, anchored to its
 * day-of-month (clamped in short months, back to the anchor afterwards).
 */
export function installmentDates(firstDate: Date, count: number): Date[] {
  const anchorDay = dateParts(firstDate).day;
  return Array.from({ length: count }, (_, i) =>
    addMonthsAnchored(firstDate, i, anchorDay),
  );
}

/** "Notebook (3/10)" — the label convention from SPEC 3.3. */
export function installmentLabel(
  description: string,
  index: number,
  total: number,
): string {
  return `${description} (${index}/${total})`;
}
