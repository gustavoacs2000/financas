'use server';

import { randomUUID } from 'node:crypto';

import { revalidatePath } from 'next/cache';

import { t } from '@/i18n/pt-BR';
import { requireWorkspaceAccess } from '@/lib/authz';
import { db } from '@/lib/db';
import {
  installmentDates,
  installmentLabel,
  splitInstallments,
} from '@/lib/domain/installments';
import { invoiceIdFor } from '@/lib/invoice-service';
import { parseCents } from '@/lib/money';
import {
  parseTags,
  transactionSchema,
  updateScopeSchema,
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

/** "Notebook (3/10)" → "Notebook", so scope=future edits can re-label. */
function stripInstallmentSuffix(description: string): string {
  return description.replace(/ \(\d+\/\d+\)$/, '');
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

async function getAccount(workspaceId: string, accountId: string) {
  return db.account.findFirst({ where: { id: accountId, workspaceId } });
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
    // Cross-workspace transfers (pró-labore PJ→PF): the destination leg
    // lives in the destination workspace — access to BOTH is required.
    const toWorkspaceId = data.toWorkspaceId || workspaceId;
    if (toWorkspaceId !== workspaceId) {
      await requireWorkspaceAccess(toWorkspaceId);
    }

    const [fromAccount, toAccount] = await Promise.all([
      getAccount(workspaceId, data.fromAccountId),
      getAccount(toWorkspaceId, data.toAccountId),
    ]);
    if (!fromAccount || !toAccount) {
      return { error: t.transactions.errors.invalidAccount };
    }

    const transferGroupId = randomUUID();
    await db.$transaction([
      db.transaction.create({
        data: {
          workspaceId,
          accountId: fromAccount.id,
          type: 'TRANSFER',
          amountCents: -cents,
          transferGroupId,
          ...sharedFields(data),
        },
      }),
      db.transaction.create({
        data: {
          workspaceId: toWorkspaceId,
          accountId: toAccount.id,
          type: 'TRANSFER',
          amountCents: cents,
          transferGroupId,
          ...sharedFields(data),
        },
      }),
    ]);
  } else {
    const account = await getAccount(workspaceId, data.accountId);
    if (!account) return { error: t.transactions.errors.invalidAccount };
    if (
      data.categoryId &&
      !(await validateCategory(workspaceId, data.categoryId, data.type))
    ) {
      return { error: t.transactions.errors.invalidCategory };
    }

    const count =
      data.type === 'EXPENSE' && data.installments
        ? Number(data.installments)
        : 1;

    if (count >= 2) {
      // N linked rows sharing installmentGroupId; the amount typed is the
      // TOTAL, remainder cents on the first installment (domain rule 5).
      const amounts = splitInstallments(cents, count);
      const dates = installmentDates(toDate(data.date), count);
      const installmentGroupId = randomUUID();
      const shared = sharedFields(data);

      await db.$transaction(async (tx) => {
        for (let i = 0; i < count; i++) {
          await tx.transaction.create({
            data: {
              workspaceId,
              accountId: account.id,
              categoryId: data.categoryId || null,
              type: data.type,
              amountCents: amounts[i],
              ...shared,
              description: installmentLabel(data.description, i + 1, count),
              date: dates[i],
              // Future installments haven't happened yet.
              status: i === 0 ? shared.status : 'PENDING',
              installmentGroupId,
              installmentIndex: i + 1,
              installmentTotal: count,
              invoiceId: await invoiceIdFor(tx, account, dates[i]),
            },
          });
        }
      });
    } else {
      await db.$transaction(async (tx) => {
        await tx.transaction.create({
          data: {
            workspaceId,
            accountId: account.id,
            categoryId: data.categoryId || null,
            type: data.type,
            amountCents: cents,
            ...sharedFields(data),
            invoiceId: await invoiceIdFor(tx, account, toDate(data.date)),
          },
        });
      });
    }
  }

  revalidatePath('/', 'layout');
  return {};
}

export async function updateTransactionAction(
  workspaceId: string,
  transactionId: string,
  input: unknown,
  scopeInput: unknown = 'one',
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsed = transactionSchema.safeParse(input);
  const scope = updateScopeSchema.catch('one').parse(scopeInput);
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
    const legs = await db.transaction.findMany({
      where: { transferGroupId: existing.transferGroupId! },
    });
    const outLeg = legs.find((leg) => leg.amountCents < 0);
    const inLeg = legs.find((leg) => leg.amountCents >= 0);
    if (!outLeg || !inLeg) return { error: t.transactions.errors.notFound };

    // Legs may live in different workspaces — access to all of them.
    for (const legWorkspaceId of new Set(legs.map((leg) => leg.workspaceId))) {
      await requireWorkspaceAccess(legWorkspaceId);
    }

    const crossWorkspace = outLeg.workspaceId !== inLeg.workspaceId;
    let fromAccountId = outLeg.accountId;
    let toAccountId = inLeg.accountId;
    if (!crossWorkspace) {
      // Same-workspace transfers may move between accounts on edit.
      const [fromAccount, toAccount] = await Promise.all([
        getAccount(outLeg.workspaceId, data.fromAccountId),
        getAccount(inLeg.workspaceId, data.toAccountId),
      ]);
      if (!fromAccount || !toAccount) {
        return { error: t.transactions.errors.invalidAccount };
      }
      fromAccountId = fromAccount.id;
      toAccountId = toAccount.id;
    }

    await db.$transaction([
      db.transaction.update({
        where: { id: outLeg.id },
        data: {
          accountId: fromAccountId,
          amountCents: -cents,
          ...sharedFields(data),
        },
      }),
      db.transaction.update({
        where: { id: inLeg.id },
        data: {
          accountId: toAccountId,
          amountCents: cents,
          ...sharedFields(data),
        },
      }),
    ]);
  } else {
    const account = await getAccount(workspaceId, data.accountId);
    if (!account) return { error: t.transactions.errors.invalidAccount };
    if (
      data.categoryId &&
      !(await validateCategory(workspaceId, data.categoryId, data.type))
    ) {
      return { error: t.transactions.errors.invalidCategory };
    }

    if (scope === 'future' && existing.installmentGroupId) {
      // "Esta e as futuras": re-label description, apply category/account
      // and the PER-INSTALLMENT amount to this and later installments.
      // Dates and statuses of future rows are preserved.
      const baseDescription = stripInstallmentSuffix(data.description);
      const rows = await db.transaction.findMany({
        where: {
          workspaceId,
          installmentGroupId: existing.installmentGroupId,
          installmentIndex: { gte: existing.installmentIndex ?? 1 },
        },
        orderBy: { installmentIndex: 'asc' },
      });

      await db.$transaction(async (tx) => {
        for (const row of rows) {
          const isCurrent = row.id === existing.id;
          const date = isCurrent ? toDate(data.date) : row.date;
          await tx.transaction.update({
            where: { id: row.id },
            data: {
              accountId: account.id,
              categoryId: data.categoryId || null,
              amountCents: cents,
              description: installmentLabel(
                baseDescription,
                row.installmentIndex ?? 1,
                row.installmentTotal ?? rows.length,
              ),
              date,
              status: isCurrent
                ? data.cleared
                  ? 'CLEARED'
                  : 'PENDING'
                : row.status,
              notes: data.notes || null,
              tags: parseTags(data.tags),
              invoiceId: await invoiceIdFor(tx, account, date),
            },
          });
        }
      });
    } else {
      await db.$transaction(async (tx) => {
        await tx.transaction.update({
          where: { id: existing.id },
          data: {
            accountId: account.id,
            categoryId: data.categoryId || null,
            type: data.type,
            amountCents: cents,
            ...sharedFields(data),
            invoiceId: await invoiceIdFor(tx, account, toDate(data.date)),
          },
        });
      });
    }
  }

  revalidatePath('/', 'layout');
  return {};
}

export async function deleteTransactionAction(
  workspaceId: string,
  transactionId: string,
  scopeInput: unknown = 'one',
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);
  const scope = updateScopeSchema.catch('one').parse(scopeInput);

  const existing = await db.transaction.findFirst({
    where: { id: transactionId, workspaceId },
  });
  if (!existing) return { error: t.transactions.errors.notFound };

  if (existing.transferGroupId) {
    // Deleting a transfer removes both legs — also across workspaces.
    const legs = await db.transaction.findMany({
      where: { transferGroupId: existing.transferGroupId },
    });
    for (const legWorkspaceId of new Set(legs.map((leg) => leg.workspaceId))) {
      await requireWorkspaceAccess(legWorkspaceId);
    }
    await db.transaction.deleteMany({
      where: { id: { in: legs.map((leg) => leg.id) } },
    });
  } else if (scope === 'future' && existing.installmentGroupId) {
    await db.transaction.deleteMany({
      where: {
        workspaceId,
        installmentGroupId: existing.installmentGroupId,
        installmentIndex: { gte: existing.installmentIndex ?? 1 },
      },
    });
  } else {
    await db.transaction.delete({ where: { id: existing.id } });
  }

  revalidatePath('/', 'layout');
  return {};
}

/** Confirms a PENDING transaction (e.g. a materialized recurrence). */
export async function confirmTransactionAction(
  workspaceId: string,
  transactionId: string,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const { count } = await db.transaction.updateMany({
    where: { id: transactionId, workspaceId, status: 'PENDING' },
    data: { status: 'CLEARED' },
  });
  if (count === 0) return { error: t.transactions.errors.notFound };

  revalidatePath('/', 'layout');
  return {};
}

/** Accounts of another workspace the user can transfer into. */
export async function listWorkspaceAccountsAction(
  workspaceId: string,
): Promise<{ id: string; name: string }[]> {
  await requireWorkspaceAccess(workspaceId);
  return db.account.findMany({
    where: { workspaceId, archived: false },
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true },
  });
}
