import { describe, expect, it } from 'vitest';

import {
  cashFlowByMonth,
  consolidatedSnapshot,
  expenseTotalsByCategory,
  netWorthByMonth,
  type ReportTransaction,
} from '@/lib/domain/reports';

const date = (value: string) => new Date(`${value}T00:00:00.000Z`);

function transaction(
  overrides: Partial<ReportTransaction> &
    Pick<ReportTransaction, 'type' | 'amountCents' | 'date'>,
): ReportTransaction {
  return {
    workspaceId: 'personal',
    accountId: 'checking',
    categoryId: null,
    ...overrides,
  };
}

describe('cashFlowByMonth', () => {
  it('returns ordered zero-filled monthly income, expense and net totals', () => {
    const rows = cashFlowByMonth(
      [
        transaction({
          type: 'INCOME',
          amountCents: 500_000,
          date: date('2026-05-01'),
        }),
        transaction({
          type: 'EXPENSE',
          amountCents: 125_000,
          date: date('2026-05-10'),
        }),
        transaction({
          type: 'TRANSFER',
          amountCents: -50_000,
          date: date('2026-05-11'),
        }),
      ],
      ['2026-04', '2026-05'],
    );

    expect(rows).toEqual([
      { month: '2026-04', incomeCents: 0, expenseCents: 0, netCents: 0 },
      {
        month: '2026-05',
        incomeCents: 500_000,
        expenseCents: 125_000,
        netCents: 375_000,
      },
    ]);
  });
});

describe('expenseTotalsByCategory', () => {
  it('groups only categorized expenses', () => {
    const totals = expenseTotalsByCategory([
      transaction({
        type: 'EXPENSE',
        amountCents: 1_000,
        categoryId: 'food',
        date: date('2026-06-01'),
      }),
      transaction({
        type: 'EXPENSE',
        amountCents: 500,
        categoryId: 'food',
        date: date('2026-06-02'),
      }),
      transaction({
        type: 'INCOME',
        amountCents: 9_999,
        categoryId: 'food',
        date: date('2026-06-03'),
      }),
    ]);
    expect(totals.get('food')).toBe(1_500);
  });
});

describe('netWorthByMonth', () => {
  it('accumulates signed account effects through each month end', () => {
    const rows = netWorthByMonth(
      [
        {
          id: 'checking',
          workspaceId: 'personal',
          initialBalanceCents: 100_000,
        },
      ],
      [
        transaction({
          type: 'INCOME',
          amountCents: 50_000,
          date: date('2026-05-10'),
        }),
        transaction({
          type: 'EXPENSE',
          amountCents: 20_000,
          date: date('2026-06-10'),
        }),
      ],
      ['2026-04', '2026-05', '2026-06'],
    );
    expect(rows.map((row) => row.balanceCents)).toEqual([
      100_000, 150_000, 130_000,
    ]);
  });
});

describe('consolidatedSnapshot', () => {
  it('neutralizes a PF→PJ transfer in consolidated flow and net worth', () => {
    const snapshot = consolidatedSnapshot(
      [
        {
          id: 'pf-account',
          workspaceId: 'pf',
          initialBalanceCents: 500_000,
        },
        {
          id: 'pj-account',
          workspaceId: 'pj',
          initialBalanceCents: 100_000,
        },
      ],
      [
        transaction({
          workspaceId: 'pf',
          accountId: 'pf-account',
          type: 'TRANSFER',
          amountCents: -80_000,
          transferGroupId: 'pro-labore',
          date: date('2026-06-05'),
        }),
        transaction({
          workspaceId: 'pj',
          accountId: 'pj-account',
          type: 'TRANSFER',
          amountCents: 80_000,
          transferGroupId: 'pro-labore',
          date: date('2026-06-05'),
        }),
        transaction({
          workspaceId: 'pf',
          type: 'INCOME',
          amountCents: 25_000,
          date: date('2026-06-10'),
        }),
      ],
    );

    expect(snapshot.balanceCents).toBe(625_000);
    expect(snapshot.incomeCents).toBe(25_000);
    expect(snapshot.expenseCents).toBe(0);
    expect(snapshot.netCents).toBe(25_000);
    expect(snapshot.workspaceBalances.get('pf')).toBe(445_000);
    expect(snapshot.workspaceBalances.get('pj')).toBe(180_000);
  });
});
