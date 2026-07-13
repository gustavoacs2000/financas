import { z } from 'zod';

import { t } from '@/i18n/pt-BR';
import { dayOfMonth, moneyInput } from '@/lib/schemas/common';

const base = z.object({
  name: z.string().trim().min(1, t.validation.nameRequired).max(60),
  initialBalance: moneyInput,
});

/**
 * Discriminated on account type so credit-card fields are required only
 * for CREDIT_CARD accounts.
 */
export const accountSchema = z.discriminatedUnion('type', [
  base.extend({
    type: z.enum(['CHECKING', 'SAVINGS', 'WALLET', 'INVESTMENT']),
  }),
  base.extend({
    type: z.literal('CREDIT_CARD'),
    closingDay: dayOfMonth,
    dueDay: dayOfMonth,
    limit: moneyInput.optional().or(z.literal('')),
  }),
]);

export type AccountInput = z.infer<typeof accountSchema>;
