import { z } from 'zod';

import { t } from '@/i18n/pt-BR';
import { dateInput, positiveMoneyInput } from '@/lib/schemas/common';

export const goalSchema = z.object({
  name: z.string().trim().min(1, t.validation.nameRequired).max(100),
  target: positiveMoneyInput,
  deadline: dateInput,
});

export const contributionSchema = z.object({
  amount: positiveMoneyInput,
  date: dateInput,
  transactionId: z.string().optional().or(z.literal('')),
});

export type GoalInput = z.infer<typeof goalSchema>;
export type ContributionInput = z.infer<typeof contributionSchema>;
