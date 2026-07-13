import { describe, expect, it } from 'vitest';

import {
  budgetPercent,
  budgetState,
  spentPerCategory,
} from '@/lib/domain/budgets';

describe('budgetState', () => {
  it('is ok below 80%', () => {
    expect(budgetState(0, 100_00)).toBe('ok');
    expect(budgetState(79_99, 100_00)).toBe('ok');
  });

  it('is warning from exactly 80% up to exactly 100%', () => {
    expect(budgetState(80_00, 100_00)).toBe('warning');
    expect(budgetState(99_99, 100_00)).toBe('warning');
    expect(budgetState(100_00, 100_00)).toBe('warning');
  });

  it('is over past 100%', () => {
    expect(budgetState(100_01, 100_00)).toBe('over');
    expect(budgetState(250_00, 100_00)).toBe('over');
  });

  it('does not fall for float thresholds on odd cents', () => {
    // 4/5 of 1103 = 882.4 → warning starts at 883 cents.
    expect(budgetState(882, 1103)).toBe('ok');
    expect(budgetState(883, 1103)).toBe('warning');
  });

  it('handles a 1-cent limit', () => {
    expect(budgetState(0, 1)).toBe('ok');
    expect(budgetState(1, 1)).toBe('warning');
    expect(budgetState(2, 1)).toBe('over');
  });
});

describe('budgetPercent', () => {
  it('rounds to the nearest integer percent', () => {
    expect(budgetPercent(0, 100_00)).toBe(0);
    expect(budgetPercent(33_33, 100_00)).toBe(33);
    expect(budgetPercent(66_66, 100_00)).toBe(67);
    expect(budgetPercent(150_00, 100_00)).toBe(150);
  });

  it('is 0 for a non-positive limit', () => {
    expect(budgetPercent(50_00, 0)).toBe(0);
  });
});

describe('spentPerCategory', () => {
  const categories = [
    { id: 'food', parentId: null },
    { id: 'market', parentId: 'food' },
    { id: 'delivery', parentId: 'food' },
    { id: 'transport', parentId: null },
  ];

  it('rolls subcategory spending up into the parent', () => {
    const spent = spentPerCategory(categories, [
      { categoryId: 'market', amountCents: 300_00 },
      { categoryId: 'delivery', amountCents: 50_00 },
    ]);
    expect(spent.get('food')).toBe(350_00);
    expect(spent.get('market')).toBe(300_00);
    expect(spent.get('delivery')).toBe(50_00);
    expect(spent.get('transport')).toBe(0);
  });

  it('counts expenses assigned directly to the parent too', () => {
    const spent = spentPerCategory(categories, [
      { categoryId: 'food', amountCents: 100_00 },
      { categoryId: 'market', amountCents: 25_00 },
    ]);
    expect(spent.get('food')).toBe(125_00);
    expect(spent.get('market')).toBe(25_00);
  });

  it('ignores sums for unknown categories', () => {
    const spent = spentPerCategory(categories, [
      { categoryId: 'ghost', amountCents: 999_00 },
    ]);
    expect(spent.get('food')).toBe(0);
    expect(spent.has('ghost')).toBe(false);
  });

  it('accumulates multiple sums for the same category', () => {
    const spent = spentPerCategory(categories, [
      { categoryId: 'transport', amountCents: 10_00 },
      { categoryId: 'transport', amountCents: 15_50 },
    ]);
    expect(spent.get('transport')).toBe(25_50);
  });
});
