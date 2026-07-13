'use server';

import { revalidatePath } from 'next/cache';

import { t } from '@/i18n/pt-BR';
import { requireWorkspaceAccess } from '@/lib/authz';
import { db } from '@/lib/db';
import { parseCents } from '@/lib/money';
import { accountSchema, type AccountInput } from '@/lib/schemas/account';

export interface ActionResult {
  error?: string;
}

function toAccountData(data: AccountInput) {
  const creditCard = data.type === 'CREDIT_CARD';
  return {
    name: data.name,
    type: data.type,
    initialBalanceCents: parseCents(data.initialBalance),
    closingDay: creditCard ? Number(data.closingDay) : null,
    dueDay: creditCard ? Number(data.dueDay) : null,
    limitCents: creditCard && data.limit ? parseCents(data.limit) : null,
  };
}

export async function createAccountAction(
  workspaceId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };

  await db.account.create({
    data: { workspaceId, ...toAccountData(parsed.data) },
  });
  revalidatePath('/', 'layout');
  return {};
}

export async function updateAccountAction(
  workspaceId: string,
  accountId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };

  const { count } = await db.account.updateMany({
    where: { id: accountId, workspaceId },
    data: toAccountData(parsed.data),
  });
  if (count === 0) return { error: t.accounts.errors.notFound };

  revalidatePath('/', 'layout');
  return {};
}

export async function setAccountArchivedAction(
  workspaceId: string,
  accountId: string,
  archived: boolean,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const { count } = await db.account.updateMany({
    where: { id: accountId, workspaceId },
    data: { archived },
  });
  if (count === 0) return { error: t.accounts.errors.notFound };

  revalidatePath('/', 'layout');
  return {};
}

export async function deleteAccountAction(
  workspaceId: string,
  accountId: string,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const account = await db.account.findFirst({
    where: { id: accountId, workspaceId },
    include: { _count: { select: { transactions: true } } },
  });
  if (!account) return { error: t.accounts.errors.notFound };
  if (account._count.transactions > 0) {
    return { error: t.accounts.errors.hasTransactions };
  }

  await db.account.delete({ where: { id: account.id } });
  revalidatePath('/', 'layout');
  return {};
}
