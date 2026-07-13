import { z } from 'zod';

import { t } from '@/i18n/pt-BR';
import { dateInput, idParam, positiveMoneyInput } from '@/lib/schemas/common';

export const recurrenceSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  description: z.string().trim().min(1, t.validation.required).max(200),
  amount: positiveMoneyInput,
  accountId: idParam.min(1, t.transactions.errors.invalidAccount),
  // '' = no category.
  categoryId: z.union([idParam, z.literal('')]),
  frequency: z.enum(['WEEKLY', 'MONTHLY', 'YEARLY']),
  // Every N periods, as a string form field (1-99).
  interval: z
    .string()
    .trim()
    .regex(/^[1-9]\d?$/, t.validation.required),
  /** First (or next) occurrence to materialize. */
  startDate: dateInput,
  // '' = never ends.
  endDate: z.union([dateInput, z.literal('')]).optional(),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export type RecurrenceInput = z.infer<typeof recurrenceSchema>;
