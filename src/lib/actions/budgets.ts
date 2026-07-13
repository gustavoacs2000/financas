'use server';

import { revalidatePath } from 'next/cache';

import { t } from '@/i18n/pt-BR';
import { requireWorkspaceAccess } from '@/lib/authz';
import { db } from '@/lib/db';
import { shiftMonthKey } from '@/lib/domain/dates';
import { parseCents } from '@/lib/money';
import { budgetSchema, monthKeyParam } from '@/lib/schemas/budget';

export interface ActionResult {
  error?: string;
}

/** Creates or updates the limit for one category in one month. */
export async function setBudgetAction(
  workspaceId: string,
  month: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsedMonth = monthKeyParam.safeParse(month);
  const parsed = budgetSchema.safeParse(input);
  if (!parsedMonth.success || !parsed.success) {
    return { error: t.auth.errors.generic };
  }

  // Budgets only make sense on expense categories of this workspace.
  const category = await db.category.findFirst({
    where: { id: parsed.data.categoryId, workspaceId, kind: 'EXPENSE' },
  });
  if (!category) return { error: t.budgets.errors.invalidCategory };

  const limitCents = parseCents(parsed.data.amount);
  await db.budget.upsert({
    where: {
      workspaceId_categoryId_month: {
        workspaceId,
        categoryId: category.id,
        month: parsedMonth.data,
      },
    },
    create: {
      workspaceId,
      categoryId: category.id,
      month: parsedMonth.data,
      limitCents,
    },
    update: { limitCents },
  });

  revalidatePath('/orcamentos');
  return {};
}

export async function deleteBudgetAction(
  workspaceId: string,
  budgetId: string,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const { count } = await db.budget.deleteMany({
    where: { id: budgetId, workspaceId },
  });
  if (count === 0) return { error: t.budgets.errors.notFound };

  revalidatePath('/orcamentos');
  return {};
}

/**
 * Copies the previous month's budgets into `month`. Categories that already
 * have a budget in `month` keep their current limit; archived categories are
 * skipped.
 */
export async function copyPreviousMonthBudgetsAction(
  workspaceId: string,
  month: string,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsedMonth = monthKeyParam.safeParse(month);
  if (!parsedMonth.success) return { error: t.auth.errors.generic };

  const previous = await db.budget.findMany({
    where: {
      workspaceId,
      month: shiftMonthKey(parsedMonth.data, -1),
      category: { archived: false },
    },
  });
  if (previous.length === 0) {
    return { error: t.budgets.errors.nothingToCopy };
  }

  await db.budget.createMany({
    data: previous.map((budget) => ({
      workspaceId,
      categoryId: budget.categoryId,
      month: parsedMonth.data,
      limitCents: budget.limitCents,
    })),
    skipDuplicates: true,
  });

  revalidatePath('/orcamentos');
  return {};
}
