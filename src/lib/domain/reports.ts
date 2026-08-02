import type { TransactionType } from '@/generated/prisma/enums';
import { balanceDelta, periodTotals, type PeriodTotals } from './balances';
import { monthKey, monthStart, shiftMonthKey } from './dates';

export interface ReportTransaction {
  workspaceId: string;
  accountId: string;
  categoryId: string | null;
  type: TransactionType;
  amountCents: number;
  date: Date;
  transferGroupId?: string | null;
}

export interface ReportAccount {
  id: string;
  workspaceId: string;
  initialBalanceCents: number;
}

export interface MonthlyCashFlow extends PeriodTotals {
  month: string;
}

export interface MonthlyNetWorth {
  month: string;
  balanceCents: number;
}

export interface ConsolidatedSnapshot extends PeriodTotals {
  balanceCents: number;
  workspaceBalances: Map<string, number>;
}

/** Realized income/expense grouped into an explicit ordered month list. */
export function cashFlowByMonth(
  transactions: readonly ReportTransaction[],
  months: readonly string[],
): MonthlyCashFlow[] {
  const rows = new Map<string, ReportTransaction[]>(
    months.map((month) => [month, []]),
  );
  for (const transaction of transactions) {
    rows.get(monthKey(transaction.date))?.push(transaction);
  }
  return months.map((month) => ({
    month,
    ...periodTotals(rows.get(month) ?? []),
  }));
}

/** Direct expense totals per category; callers can present parent/child labels. */
export function expenseTotalsByCategory(
  transactions: readonly ReportTransaction[],
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const transaction of transactions) {
    if (transaction.type !== 'EXPENSE' || !transaction.categoryId) continue;
    totals.set(
      transaction.categoryId,
      (totals.get(transaction.categoryId) ?? 0) + transaction.amountCents,
    );
  }
  return totals;
}

/**
 * End-of-month account balance history. Initial balances are included in
 * every month; each transaction contributes from its calendar month onward.
 */
export function netWorthByMonth(
  accounts: readonly ReportAccount[],
  transactions: readonly ReportTransaction[],
  months: readonly string[],
): MonthlyNetWorth[] {
  const initial = accounts.reduce(
    (total, account) => total + account.initialBalanceCents,
    0,
  );
  return months.map((month) => {
    const endExclusive = monthStart(shiftMonthKey(month, 1));
    const delta = transactions.reduce(
      (total, transaction) =>
        transaction.date < endExclusive
          ? total + balanceDelta(transaction)
          : total,
      0,
    );
    return { month, balanceCents: initial + delta };
  });
}

/**
 * PF+PJ consolidated snapshot. Income/expense totals ignore every transfer;
 * signed transfer legs cancel in the aggregate balance, including PF↔PJ.
 */
export function consolidatedSnapshot(
  accounts: readonly ReportAccount[],
  transactions: readonly ReportTransaction[],
): ConsolidatedSnapshot {
  const workspaceBalances = new Map<string, number>();
  for (const account of accounts) {
    workspaceBalances.set(
      account.workspaceId,
      (workspaceBalances.get(account.workspaceId) ?? 0) +
        account.initialBalanceCents,
    );
  }
  for (const transaction of transactions) {
    workspaceBalances.set(
      transaction.workspaceId,
      (workspaceBalances.get(transaction.workspaceId) ?? 0) +
        balanceDelta(transaction),
    );
  }

  const totals = periodTotals(transactions);
  return {
    ...totals,
    balanceCents: [...workspaceBalances.values()].reduce(
      (total, balance) => total + balance,
      0,
    ),
    workspaceBalances,
  };
}
