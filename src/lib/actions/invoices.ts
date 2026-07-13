'use server';

import { randomUUID } from 'node:crypto';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { t } from '@/i18n/pt-BR';
import { requireWorkspaceAccess } from '@/lib/authz';
import { db } from '@/lib/db';
import { parseCents } from '@/lib/money';
import { idParam, positiveMoneyInput } from '@/lib/schemas/common';

export interface ActionResult {
  error?: string;
}

const payInvoiceSchema = z.object({
  fromAccountId: idParam,
  amount: positiveMoneyInput,
});

/**
 * Paying an invoice = transfer from a bank account to the card account
 * (domain rule 6); the invoice is then marked PAID.
 */
export async function payInvoiceAction(
  workspaceId: string,
  invoiceId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsed = payInvoiceSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };
  const cents = parseCents(parsed.data.amount);

  const invoice = await db.invoice.findFirst({
    where: { id: invoiceId, account: { workspaceId } },
    include: { account: true },
  });
  if (!invoice) return { error: t.invoices.errors.notFound };

  const fromAccount = await db.account.findFirst({
    where: {
      id: parsed.data.fromAccountId,
      workspaceId,
      type: { not: 'CREDIT_CARD' },
    },
  });
  if (!fromAccount) return { error: t.transactions.errors.invalidAccount };

  const transferGroupId = randomUUID();
  const shared = {
    type: 'TRANSFER' as const,
    // Payment date = calendar today (UTC-midnight storage convention).
    date: new Date(`${new Date().toLocaleDateString('en-CA')}T00:00:00.000Z`),
    description: t.invoices.pay.paymentDescription(invoice.referenceMonth),
    status: 'CLEARED' as const,
    transferGroupId,
  };

  await db.$transaction([
    db.transaction.create({
      data: {
        workspaceId,
        accountId: fromAccount.id,
        amountCents: -cents,
        ...shared,
      },
    }),
    db.transaction.create({
      data: {
        workspaceId,
        accountId: invoice.accountId,
        amountCents: cents,
        ...shared,
      },
    }),
    db.invoice.update({
      where: { id: invoice.id },
      data: { status: 'PAID' },
    }),
  ]);

  revalidatePath('/', 'layout');
  return {};
}
