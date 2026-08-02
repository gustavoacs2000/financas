'use server';

import { revalidatePath } from 'next/cache';

import { t } from '@/i18n/pt-BR';
import { requireWorkspaceAccess } from '@/lib/authz';
import { db } from '@/lib/db';
import { parseCents } from '@/lib/money';
import { contributionSchema, goalSchema } from '@/lib/schemas/goal';

export interface ActionResult {
  error?: string;
}

function toDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export async function createGoalAction(
  workspaceId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };

  await db.goal.create({
    data: {
      workspaceId,
      name: parsed.data.name,
      targetCents: parseCents(parsed.data.target),
      deadline: toDate(parsed.data.deadline),
    },
  });
  revalidatePath('/metas');
  revalidatePath('/');
  return {};
}

export async function updateGoalAction(
  workspaceId: string,
  goalId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };

  const { count } = await db.goal.updateMany({
    where: { id: goalId, workspaceId },
    data: {
      name: parsed.data.name,
      targetCents: parseCents(parsed.data.target),
      deadline: toDate(parsed.data.deadline),
    },
  });
  if (count === 0) return { error: t.goals.errors.notFound };

  revalidatePath('/metas');
  revalidatePath('/');
  return {};
}

export async function toggleGoalArchivedAction(
  workspaceId: string,
  goalId: string,
  archived: boolean,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);
  const { count } = await db.goal.updateMany({
    where: { id: goalId, workspaceId },
    data: { archived },
  });
  if (count === 0) return { error: t.goals.errors.notFound };

  revalidatePath('/metas');
  revalidatePath('/');
  return {};
}

export async function addGoalContributionAction(
  workspaceId: string,
  goalId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);
  const parsed = contributionSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };

  const goal = await db.goal.findFirst({
    where: { id: goalId, workspaceId },
    select: { id: true },
  });
  if (!goal) return { error: t.goals.errors.notFound };

  const transactionId = parsed.data.transactionId || null;
  if (transactionId) {
    const transaction = await db.transaction.findFirst({
      where: { id: transactionId, workspaceId },
      select: { id: true },
    });
    if (!transaction) return { error: t.goals.errors.invalidTransaction };
  }

  try {
    await db.goalContribution.create({
      data: {
        goalId,
        amountCents: parseCents(parsed.data.amount),
        date: toDate(parsed.data.date),
        transactionId,
      },
    });
  } catch {
    return { error: t.goals.errors.contributionFailed };
  }

  revalidatePath('/metas');
  revalidatePath('/');
  return {};
}

export async function deleteGoalContributionAction(
  workspaceId: string,
  goalId: string,
  contributionId: string,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const goal = await db.goal.findFirst({
    where: { id: goalId, workspaceId },
    select: { id: true },
  });
  if (!goal) return { error: t.goals.errors.notFound };

  const { count } = await db.goalContribution.deleteMany({
    where: { id: contributionId, goalId },
  });
  if (count === 0) return { error: t.goals.errors.contributionNotFound };

  revalidatePath('/metas');
  revalidatePath('/');
  return {};
}
