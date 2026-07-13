import { z } from 'zod';

import { t } from '@/i18n/pt-BR';
import { positiveMoneyInput } from '@/lib/schemas/common';

/** Budget month key, e.g. "2026-07". */
export const monthKeyParam = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const budgetSchema = z.object({
  categoryId: z.string().min(1, t.validation.required),
  amount: positiveMoneyInput,
});

export type BudgetInput = z.infer<typeof budgetSchema>;
