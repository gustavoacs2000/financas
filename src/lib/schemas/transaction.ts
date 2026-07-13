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
  // '' or '1' = not installed; 2..72 = split into N monthly installments
  // (only meaningful for EXPENSE on create; ignored elsewhere).
  installments: z
    .string()
    .trim()
    .regex(/^\d*$/, t.validation.required)
    .refine(
      (value) => !value || (Number(value) >= 1 && Number(value) <= 72),
      t.transactions.errors.invalidInstallments,
    )
    .optional()
    .or(z.literal('')),
});

/**
 * Transfer between two accounts — same workspace or across workspaces
 * (e.g. pró-labore PJ→PF). '' toWorkspaceId = same workspace.
 */
export const transferSchema = base
  .extend({
    type: z.literal('TRANSFER'),
    fromAccountId: idParam.min(1, t.transactions.errors.invalidAccount),
    toAccountId: idParam.min(1, t.transactions.errors.invalidAccount),
    toWorkspaceId: z.union([idParam, z.literal('')]).optional(),
  })
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    message: t.transactions.errors.sameAccounts,
    path: ['toAccountId'],
  });

export const updateScopeSchema = z.enum(['one', 'future']);
export type UpdateScope = z.infer<typeof updateScopeSchema>;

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
