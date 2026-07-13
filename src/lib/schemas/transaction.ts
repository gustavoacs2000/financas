import { z } from 'zod';

import { t } from '@/i18n/pt-BR';
import { dateInput, idParam, positiveMoneyInput } from '@/lib/schemas/common';

const base = z.object({
  description: z.string().trim().min(1, t.validation.required).max(200),
  amount: positiveMoneyInput,
  date: dateInput,
  cleared: z.boolean(),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  tags: z.string().trim().max(200).optional().or(z.literal('')),
});

/** Income and expense entries. */
export const entrySchema = base.extend({
  type: z.enum(['INCOME', 'EXPENSE']),
  accountId: idParam.min(1, t.transactions.errors.invalidAccount),
  // '' = no category.
  categoryId: z.union([idParam, z.literal('')]),
});

/** Transfer between two accounts of the same workspace. */
export const transferSchema = base
  .extend({
    type: z.literal('TRANSFER'),
    fromAccountId: idParam.min(1, t.transactions.errors.invalidAccount),
    toAccountId: idParam.min(1, t.transactions.errors.invalidAccount),
  })
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    message: t.transactions.errors.sameAccounts,
    path: ['toAccountId'],
  });

export const transactionSchema = z.union([entrySchema, transferSchema]);

export type EntryInput = z.infer<typeof entrySchema>;
export type TransferInput = z.infer<typeof transferSchema>;
export type TransactionInput = z.infer<typeof transactionSchema>;

/** Parses the comma-separated tags field into a clean string array. */
export function parseTags(tags: string | undefined): string[] {
  if (!tags) return [];
  return [
    ...new Set(
      tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ];
}
