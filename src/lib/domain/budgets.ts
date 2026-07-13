/**
 * Budget math (SPEC 3.5). A budget caps EXPENSE spending for one category in
 * one month ("YYYY-MM"). Spending counts CLEARED and PENDING expenses, and a
 * budget on a parent category also covers its subcategories.
 */

export type BudgetState = 'ok' | 'warning' | 'over';

/**
 * Progress state: ok (< 80%), warning (80–100%), over (> 100%).
 * Integer-only math so threshold cents never hit float rounding.
 */
export function budgetState(
  spentCents: number,
  limitCents: number,
): BudgetState {
  if (spentCents > limitCents) return 'over';
  if (spentCents * 5 >= limitCents * 4) return 'warning';
  return 'ok';
}

/** Percentage of the limit used, rounded. Expects limitCents > 0. */
export function budgetPercent(spentCents: number, limitCents: number): number {
  if (limitCents <= 0) return 0;
  return Math.round((spentCents / limitCents) * 100);
}

export interface CategoryNode {
  id: string;
  parentId: string | null;
}

export interface CategoryExpenseSum {
  categoryId: string;
  amountCents: number;
}

/**
 * Total spent per category, where a parent category accumulates its
 * children's spending on top of its own (the tree is two levels deep).
 * Sums for category ids not present in `categories` are ignored.
 */
export function spentPerCategory(
  categories: readonly CategoryNode[],
  expenseSums: readonly CategoryExpenseSum[],
): Map<string, number> {
  const own = new Map<string, number>(
    categories.map((category) => [category.id, 0]),
  );
  for (const sum of expenseSums) {
    const current = own.get(sum.categoryId);
    if (current !== undefined) own.set(sum.categoryId, current + sum.amountCents);
  }

  const total = new Map(own);
  for (const category of categories) {
    if (!category.parentId) continue;
    const parentTotal = total.get(category.parentId);
    if (parentTotal !== undefined) {
      total.set(category.parentId, parentTotal + own.get(category.id)!);
    }
  }
  return total;
}
