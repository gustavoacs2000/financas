import { addMonthsAnchored, dateParts, monthKey, shiftMonthKey } from './dates';

export interface GoalContributionInput {
  amountCents: number;
  date: Date;
}

export interface GoalProjection {
  contributedCents: number;
  remainingCents: number;
  progressPercent: number;
  averageMonthlyCents: number;
  projectedDate: Date | null;
}

/**
 * Goal progress and completion projection (SPEC 3.6). The pace is the average
 * contribution in the current calendar month plus the previous two months;
 * months with no contribution count as zero.
 */
export function projectGoal(
  targetCents: number,
  contributions: readonly GoalContributionInput[],
  asOf: Date,
): GoalProjection {
  const eligible = contributions.filter((item) => item.date <= asOf);
  const contributedCents = eligible.reduce(
    (total, item) => total + item.amountCents,
    0,
  );
  const remainingCents = Math.max(0, targetCents - contributedCents);
  const progressPercent =
    targetCents > 0
      ? Math.min(100, Math.round((contributedCents / targetCents) * 100))
      : 100;

  const currentMonth = monthKey(asOf);
  const recentMonths = new Set([
    shiftMonthKey(currentMonth, -2),
    shiftMonthKey(currentMonth, -1),
    currentMonth,
  ]);
  const recentTotal = eligible.reduce(
    (total, item) =>
      recentMonths.has(monthKey(item.date)) ? total + item.amountCents : total,
    0,
  );
  const averageMonthlyCents = Math.round(recentTotal / 3);

  let projectedDate: Date | null = null;
  if (remainingCents === 0) {
    projectedDate = asOf;
  } else if (averageMonthlyCents > 0) {
    const monthsNeeded = Math.ceil(remainingCents / averageMonthlyCents);
    projectedDate = addMonthsAnchored(asOf, monthsNeeded, dateParts(asOf).day);
  }

  return {
    contributedCents,
    remainingCents,
    progressPercent,
    averageMonthlyCents,
    projectedDate,
  };
}
