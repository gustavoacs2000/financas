import { describe, expect, it } from 'vitest';

import {
  balanceDelta,
  computeBalance,
  periodTotals,
} from '@/lib/domain/balances';

describe('balanceDelta', () => {
  it('income adds', () => {
    expect(balanceDelta({ type: 'INCOME', amountCents: 1000 })).toBe(1000);
  });

  it('expense subtracts', () => {
    expect(balanceDelta({ type: 'EXPENSE', amountCents: 1000 })).toBe(-1000);
  });

  it('transfer legs are already signed', () => {
    expect(balanceDelta({ type: 'TRANSFER', amountCents: -500 })).toBe(-500);
    expect(balanceDelta({ type: 'TRANSFER', amountCents: 500 })).toBe(500);
  });
});

describe('computeBalance', () => {
  it('starts from the initial balance', () => {
    expect(computeBalance(12345, [])).toBe(12345);
  });

  it('combines all transaction types', () => {
    const balance = computeBalance(10000, [
      { type: 'INCOME', amountCents: 5000 },
      { type: 'EXPENSE', amountCents: 3000 },
      { type: 'TRANSFER', amountCents: -2000 },
      { type: 'TRANSFER', amountCents: 1000 },
    ]);
    expect(balance).toBe(10000 + 5000 - 3000 - 2000 + 1000);
  });

  it('supports negative balances', () => {
    expect(computeBalance(0, [{ type: 'EXPENSE', amountCents: 100 }])).toBe(
      -100,
    );
  });

  it('a transfer between two accounts conserves total money', () => {
    const out = { type: 'TRANSFER', amountCents: -700 } as const;
    const into = { type: 'TRANSFER', amountCents: 700 } as const;
    expect(computeBalance(1000, [out]) + computeBalance(0, [into])).toBe(1000);
  });
});

describe('periodTotals', () => {
  it('sums income and expenses, ignores transfers', () => {
    const totals = periodTotals([
      { type: 'INCOME', amountCents: 5000 },
      { type: 'INCOME', amountCents: 2500 },
      { type: 'EXPENSE', amountCents: 1000 },
      { type: 'TRANSFER', amountCents: -9999 },
      { type: 'TRANSFER', amountCents: 9999 },
    ]);
    expect(totals).toEqual({
      incomeCents: 7500,
      expenseCents: 1000,
      netCents: 6500,
    });
  });

  it('empty list is all zeros', () => {
    expect(periodTotals([])).toEqual({
      incomeCents: 0,
      expenseCents: 0,
      netCents: 0,
    });
  });
});
