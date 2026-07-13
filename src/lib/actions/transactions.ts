'use server';

import { randomUUID } from 'node:crypto';

import { revalidatePath } from 'next/cache';

import { t } from '@/i18n/pt-BR';
import { requireWorkspaceAccess } from '@/lib/authz';
import { db } from '@/lib/db';
import { parseCents } from '@/lib/money';
import {
  parseTags,
  transactionSchema,
  type EntryInput,
  type TransferInput,
} from '@/lib/schemas/transaction';

export interface ActionResult {
  error?: string;
}

/** "YYYY-MM-DD" → UTC midnight, the convention for calendar dates. */
function toDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function sharedFields(data: EntryInput | TransferInput) {
  return {
    description: data.description,
    date: toDate(data.date),
    status: data.cleared ? ('CLEARED' as const) : ('PENDING' as const),
    notes: data.notes || null,
    tags: parseTags(data.tags),
  };
}

async function validateAccount(
  workspaceId: string,
  accountId: string,
): Promise<boolean> {
  const account = await db.account.findFirst({
    where: { id: accountId, workspaceId },
  });
  return !!account;
}

/** Category must belong to the workspace and match the entry kind. */
async function validateCategory(
  workspaceId: string,
  categoryId: string,
  type: 'INCOME' | 'EXPENSE',
): Promise<boolean> {
  const category = await db.category.findFirst({
    where: { id: categoryId, workspaceId, kind: type },
  });
  return !!category;
}

async function validateEntry(
  workspaceId: string,
  data: EntryInput,
): Promise<ActionResult> {
  if (!(await validateAccount(workspaceId, data.accountId))) {
    return { error: t.transactions.errors.invalidAccount };
  }
  if (
    data.categoryId &&
    !(await validateCategory(workspaceId, data.categoryId, data.type))
  ) {
    return { error: t.transactions.errors.invalidCategory };
  }
  return {};
}

async function validateTransfer(
  workspaceId: string,
  data: TransferInput,
): Promise<ActionResult> {
  const validAccounts = await Promise.all([
    validateAccount(workspaceId, data.fromAccountId),
    validateAccount(workspaceId, data.toAccountId),
  ]);
  if (validAccounts.includes(false)) {
    return { error: t.transactions.errors.invalidAccount };
  }
  return {};
}

export async function createTransactionAction(
  workspaceId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };
  const data = parsed.data;
  const cents = parseCents(data.amount);

  if (data.type === 'TRANSFER') {
    const invalid = await validateTransfer(workspaceId, data);
    if (invalid.error) return invalid;

    const transferGroupId = randomUUID();
    // Two linked legs, created atomically: negative out, positive in.
    await db.$transaction([
      db.transaction.create({
        data: {
          workspaceId,
          accountId: data.fromAccountId,
          type: 'TRANSFER',
          amountCents: -cents,
          transferGroupId,
          ...sharedFields(data),
        },
      }),
      db.transaction.create({
        data: {
          workspaceId,
          accountId: data.toAccountId,
          type: 'TRANSFER',
          amountCents: cents,
          transferGroupId,
          ...sharedFields(data),
        },
      }),
    ]);
  } else {
    const invalid = await validateEntry(workspaceId, data);
    if (invalid.error) return invalid;

    await db.transaction.create({
      data: {
        workspaceId,
        accountId: data.accountId,
        categoryId: data.categoryId || null,
        type: data.type,
        amountCents: cents,
        ...sharedFields(data),
      },
    });
  }

  revalidatePath('/', 'layout');
  return {};
}

export async function updateTransactionAction(
  workspaceId: string,
  transactionId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };
  const data = parsed.data;
  const cents = parseCents(data.amount);

  const existing = await db.transaction.findFirst({
    where: { id: transactionId, workspaceId },
  });
  if (!existing) return { error: t.transactions.errors.notFound };

  // A transfer stays a transfer; an entry stays income/expense.
  if ((existing.type === 'TRANSFER') !== (data.type === 'TRANSFER')) {
    return { error: t.auth.errors.generic };
  }

  if (data.type === 'TRANSFER') {
    const invalid = await validateTransfer(workspaceId, data);
    if (invalid.error) return invalid;

    const legs = await db.transaction.findMany({
      where: { transferGroupId: existing.transferGroupId!, workspaceId },
    });
    const outLeg = legs.find((leg) => leg.amountCents < 0);
    const inLeg = legs.find((leg) => leg.amountCents >= 0);
    if (!outLeg || !inLeg) return { error: t.transactions.errors.notFound };

    // Both legs move together, atomically.
    await db.$transaction([
      db.transaction.update({
        where: { id: outLeg.id },
        data: {
          accountId: data.fromAccountId,
          amountCents: -cents,
          ...sharedFields(data),
        },
      }),
      db.transaction.update({
        where: { id: inLeg.id },
        data: {
          accountId: data.toAccountId,
          amountCents: cents,
          ...sharedFields(data),
        },
      }),
    ]);
  } else {
    const invalid = await validateEntry(workspaceId, data);
    if (invalid.error) return invalid;

    await db.transaction.update({
      where: { id: existing.id },
      data: {
        accountId: data.accountId,
        categoryId: data.categoryId || null,
        type: data.type,
        amountCents: cents,
        ...sharedFields(data),
      },
    });
  }

  revalidatePath('/', 'layout');
  return {};
}

export async function deleteTransactionAction(
  workspaceId: string,
  transactionId: string,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const existing = await db.transaction.findFirst({
    where: { id: transactionId, workspaceId },
  });
  if (!existing) return { error: t.transactions.errors.notFound };

  if (existing.transferGroupId) {
    // Deleting a transfer removes both legs.
    await db.transaction.deleteMany({
      where: { transferGroupId: existing.transferGroupId, workspaceId },
    });
  } else {
    await db.transaction.delete({ where: { id: existing.id } });
  }

  revalidatePath('/', 'layout');
  return {};
}
