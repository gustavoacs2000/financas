'use server';

import { revalidatePath } from 'next/cache';

import { t } from '@/i18n/pt-BR';
import { requireWorkspaceAccess } from '@/lib/authz';
import { db } from '@/lib/db';
import {
  categorizeDescription,
  type CategoryRule,
} from '@/lib/domain/import-rules';
import {
  classifyEntries,
  entryTransactionType,
  type ExistingTransaction,
} from '@/lib/domain/statements';
import { invoiceIdFor } from '@/lib/invoice-service';
import {
  duplicateCheckSchema,
  importSubmitSchema,
} from '@/lib/schemas/import';

export interface ActionResult {
  error?: string;
}

function toDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export interface DuplicateCheckRow {
  duplicate: boolean;
  /** Category suggested by an auto-categorization rule, if any. */
  suggestedCategoryId: string | null;
}

/**
 * Server-side pass over parsed statement rows: flags entries already stored in
 * the account and suggests categories from the workspace's rules. Read-only —
 * nothing is written until the user confirms the import.
 */
export async function checkImportEntriesAction(
  workspaceId: string,
  input: unknown,
): Promise<{ rows?: DuplicateCheckRow[]; error?: string }> {
  await requireWorkspaceAccess(workspaceId);
  const parsed = duplicateCheckSchema.safeParse(input);
  if (!parsed.success) return { error: t.imports.errors.failed };

  const account = await db.account.findFirst({
    where: { id: parsed.data.accountId, workspaceId },
    select: { id: true },
  });
  if (!account) return { error: t.imports.errors.accountNotFound };

  const entries = parsed.data.entries.map((entry) => ({
    date: toDate(entry.date),
    amountCents: entry.amountCents,
    description: entry.description,
  }));

  // Only compare against the window the file actually covers.
  const dates = entries.map((entry) => entry.date.getTime());
  const existing: ExistingTransaction[] = entries.length
    ? await db.transaction.findMany({
        where: {
          workspaceId,
          accountId: account.id,
          date: {
            gte: new Date(Math.min(...dates)),
            lte: new Date(Math.max(...dates)),
          },
        },
        select: {
          date: true,
          amountCents: true,
          type: true,
          description: true,
        },
      })
    : [];

  const rules: CategoryRule[] = await db.importRule.findMany({
    where: { workspaceId },
    select: { pattern: true, categoryId: true },
  });

  const classified = classifyEntries(entries, existing);
  return {
    rows: classified.map((entry) => ({
      duplicate: entry.duplicate,
      suggestedCategoryId: categorizeDescription(entry.description, rules),
    })),
  };
}

/**
 * Creates the confirmed statement rows as transactions. Everything happens in
 * one prisma transaction so a partial import can never land, and card accounts
 * still route each expense to the right invoice cycle (domain rule 6).
 */
export async function importTransactionsAction(
  workspaceId: string,
  input: unknown,
): Promise<{ imported?: number; error?: string }> {
  await requireWorkspaceAccess(workspaceId);
  const parsed = importSubmitSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? t.imports.errors.failed };
  }

  const account = await db.account.findFirst({
    where: { id: parsed.data.accountId, workspaceId },
    select: { id: true, type: true, closingDay: true, dueDay: true },
  });
  if (!account) return { error: t.imports.errors.accountNotFound };

  // Every referenced category must belong to this workspace (domain rule 2).
  const categoryIds = [
    ...new Set(
      parsed.data.entries
        .map((entry) => entry.categoryId)
        .filter((id): id is string => !!id),
    ),
  ];
  if (categoryIds.length > 0) {
    const found = await db.category.count({
      where: { id: { in: categoryIds }, workspaceId },
    });
    if (found !== categoryIds.length) {
      return { error: t.imports.errors.categoryNotFound };
    }
  }

  try {
    await db.$transaction(async (tx) => {
      for (const entry of parsed.data.entries) {
        const date = toDate(entry.date);
        const { type, amountCents } = entryTransactionType(entry);
        await tx.transaction.create({
          data: {
            workspaceId,
            accountId: account.id,
            categoryId: entry.categoryId ?? null,
            type,
            amountCents,
            date,
            description: entry.description,
            status: 'CLEARED',
            invoiceId:
              type === 'EXPENSE' ? await invoiceIdFor(tx, account, date) : null,
          },
        });
      }
    });
  } catch {
    return { error: t.imports.errors.failed };
  }

  revalidatePath('/transacoes');
  revalidatePath('/contas');
  revalidatePath('/relatorios');
  revalidatePath('/orcamentos');
  revalidatePath('/');
  return { imported: parsed.data.entries.length };
}
