import type { TransactionType } from '@/generated/prisma/enums';

/**
 * Balance math. Sign convention (see prisma/schema.prisma):
 * - INCOME and EXPENSE store POSITIVE amountCents; sign derives from type.
 * - TRANSFER legs store SIGNED amountCents: negative on the source account,
 *   positive on the destination — the two legs share a transferGroupId.
 */

export interface BalanceInput {
  type: TransactionType;
  amountCents: number;
}

/** Signed effect of one transaction on its account's balance. */
export function balanceDelta(transaction: BalanceInput): number {
  switch (transaction.type) {
    case 'INCOME':
      return transaction.amountCents;
    case 'EXPENSE':
      return -transaction.amountCents;
    case 'TRANSFER':
      return transaction.amountCents;
  }
}

/** Current balance: initial + sum of transaction effects. Never stored. */
export function computeBalance(
  initialBalanceCents: number,
  transactions: readonly BalanceInput[],
): number {
  return transactions.reduce(
    (total, transaction) => total + balanceDelta(transaction),
    initialBalanceCents,
  );
}

export interface PeriodTotals {
  incomeCents: number;
  expenseCents: number;
  netCents: number;
}

/**
 * Income/expense totals for a list of transactions. Transfers move money
 * between accounts and are NEVER counted as income or expense.
 */
export function periodTotals(
  transactions: readonly BalanceInput[],
): PeriodTotals {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const transaction of transactions) {
    if (transaction.type === 'INCOME') incomeCents += transaction.amountCents;
    if (transaction.type === 'EXPENSE') expenseCents += transaction.amountCents;
  }
  return { incomeCents, expenseCents, netCents: incomeCents - expenseCents };
}
