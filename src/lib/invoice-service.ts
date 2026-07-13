import type { Prisma } from '@/generated/prisma/client';
import { invoiceCycleFor } from '@/lib/domain/invoices';

interface CardAccount {
  id: string;
  type: string;
  closingDay: number | null;
  dueDay: number | null;
}

/**
 * Card expenses/refunds attach to the invoice of their cycle (domain rule
 * 6). Finds or creates the Invoice row for the purchase date; returns null
 * for non-card accounts (and for transfers, which the caller never routes
 * here). Safe inside interactive transactions.
 */
export async function invoiceIdFor(
  tx: Prisma.TransactionClient,
  account: CardAccount,
  date: Date,
): Promise<string | null> {
  if (
    account.type !== 'CREDIT_CARD' ||
    account.closingDay == null ||
    account.dueDay == null
  ) {
    return null;
  }
  const cycle = invoiceCycleFor(date, account.closingDay, account.dueDay);
  const invoice = await tx.invoice.upsert({
    where: {
      accountId_referenceMonth: {
        accountId: account.id,
        referenceMonth: cycle.referenceMonth,
      },
    },
    create: {
      accountId: account.id,
      referenceMonth: cycle.referenceMonth,
      closingDate: cycle.closingDate,
      dueDate: cycle.dueDate,
    },
    update: {},
  });
  return invoice.id;
}
