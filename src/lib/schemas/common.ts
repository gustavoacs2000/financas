import { z } from 'zod';

import { t } from '@/i18n/pt-BR';
import { parseCents } from '@/lib/money';

function isParseableMoney(value: string): boolean {
  try {
    parseCents(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Money is typed as a pt-BR string in forms ("1.234,56") and converted to
 * integer cents with parseCents at the action boundary.
 */
export const moneyInput = z
  .string()
  .trim()
  .min(1, t.validation.required)
  .refine(isParseableMoney, t.validation.amountFormat);

export const positiveMoneyInput = moneyInput.refine(
  (value) => isParseableMoney(value) && parseCents(value) > 0,
  t.validation.amountPositive,
);

/** Calendar date from <input type="date">, kept as "YYYY-MM-DD". */
export const dateInput = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, t.validation.dateRequired)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, t.validation.dateRequired);

/**
 * Day of month (1-31) for credit-card closing/due days. Kept as string in
 * forms (like money) and converted with Number() at the action boundary.
 */
export const dayOfMonth = z
  .string()
  .trim()
  .regex(/^([1-9]|[12]\d|3[01])$/, t.validation.dayRange);

export const idParam = z.string().min(1);
