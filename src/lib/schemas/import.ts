import { z } from 'zod';

import { t } from '@/i18n/pt-BR';
import { dateInput } from '@/lib/schemas/common';

/** One statement line as posted back by the import wizard. */
export const importEntrySchema = z.object({
  date: dateInput,
  /** Signed cents, statement convention: negative leaves the account. */
  amountCents: z
    .number()
    .int(t.validation.amountInvalid)
    .refine((value) => value !== 0, t.validation.amountPositive)
    .refine(
      (value) => Number.isSafeInteger(value) && Math.abs(value) <= 1_000_000_000_00,
      t.validation.amountInvalid,
    ),
  description: z.string().trim().min(1, t.validation.nameRequired).max(200),
  categoryId: z.string().nullish(),
});

/** Guards against a single request creating an unbounded number of rows. */
const MAX_IMPORT_ROWS = 2000;

export const importSubmitSchema = z.object({
  accountId: z.string().min(1, t.validation.accountRequired),
  entries: z
    .array(importEntrySchema)
    .min(1, t.imports.errors.noRows)
    .max(MAX_IMPORT_ROWS, t.imports.errors.tooManyRows),
});

export const duplicateCheckSchema = z.object({
  accountId: z.string().min(1, t.validation.accountRequired),
  entries: z
    .array(
      z.object({
        date: dateInput,
        amountCents: z.number().int(),
        description: z.string().max(200),
      }),
    )
    .max(MAX_IMPORT_ROWS, t.imports.errors.tooManyRows),
});

export const importRuleSchema = z.object({
  pattern: z
    .string()
    .trim()
    .min(2, t.imports.errors.patternTooShort)
    .max(80, t.imports.errors.patternTooLong),
  categoryId: z.string().min(1, t.validation.categoryRequired),
});

export type ImportEntryInput = z.infer<typeof importEntrySchema>;
export type ImportSubmitInput = z.infer<typeof importSubmitSchema>;
export type ImportRuleInput = z.infer<typeof importRuleSchema>;
