'use server';

import { revalidatePath } from 'next/cache';

import { t } from '@/i18n/pt-BR';
import { requireWorkspaceAccess } from '@/lib/authz';
import { db } from '@/lib/db';
import { dateParts } from '@/lib/domain/dates';
import { parseCents } from '@/lib/money';
import {
  recurrenceSchema,
  type RecurrenceInput,
} from '@/lib/schemas/recurrence';

export interface ActionResult {
  error?: string;
}

function toDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

async function toRecurrenceData(workspaceId: string, data: RecurrenceInput) {
  const account = await db.account.findFirst({
    where: { id: data.accountId, workspaceId },
  });
  if (!account) return { error: t.transactions.errors.invalidAccount };

  if (data.categoryId) {
    const category = await db.category.findFirst({
      where: { id: data.categoryId, workspaceId, kind: data.type },
    });
    if (!category) return { error: t.transactions.errors.invalidCategory };
  }

  const startDate = toDate(data.startDate);
  return {
    data: {
      accountId: account.id,
      categoryId: data.categoryId || null,
      type: data.type,
      amountCents: parseCents(data.amount),
      description: data.description,
      notes: data.notes || null,
      frequency: data.frequency,
      interval: Number(data.interval),
      nextRunDate: startDate,
      // The day of the first occurrence anchors MONTHLY/YEARLY clamping.
      anchorDay: dateParts(startDate).day,
      endDate: data.endDate ? toDate(data.endDate) : null,
    },
  };
}

export async function createRecurrenceAction(
  workspaceId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsed = recurrenceSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };

  const result = await toRecurrenceData(workspaceId, parsed.data);
  if ('error' in result) return result;

  await db.recurrence.create({ data: { workspaceId, ...result.data } });
  revalidatePath('/', 'layout');
  return {};
}

export async function updateRecurrenceAction(
  workspaceId: string,
  recurrenceId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsed = recurrenceSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };

  const existing = await db.recurrence.findFirst({
    where: { id: recurrenceId, workspaceId },
  });
  if (!existing) return { error: t.recurrences.errors.notFound };

  const result = await toRecurrenceData(workspaceId, parsed.data);
  if ('error' in result) return result;

  await db.recurrence.update({
    where: { id: existing.id },
    data: result.data,
  });
  revalidatePath('/', 'layout');
  return {};
}

/** Materialized transactions are kept (recurrenceId becomes null). */
export async function deleteRecurrenceAction(
  workspaceId: string,
  recurrenceId: string,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const { count } = await db.recurrence.deleteMany({
    where: { id: recurrenceId, workspaceId },
  });
  if (count === 0) return { error: t.recurrences.errors.notFound };

  revalidatePath('/', 'layout');
  return {};
}
