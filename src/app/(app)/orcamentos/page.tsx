import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import {
  BudgetRowActions,
  CopyPreviousMonthButton,
  NewBudgetButton,
} from '@/components/budgets/budget-actions';
import type {
  BudgetCategoryOption,
  BudgetFormValues,
} from '@/components/budgets/budget-dialog';
import { CategoryIcon } from '@/components/category-icon';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { db } from '@/lib/db';
import {
  budgetPercent,
  budgetState,
  spentPerCategory,
  type BudgetState,
} from '@/lib/domain/budgets';
import {
  calendarToday,
  monthKey,
  monthStart,
  shiftMonthKey,
} from '@/lib/domain/dates';
import { formatCents, formatCentsPlain } from '@/lib/money';
import { monthKeyParam } from '@/lib/schemas/budget';
import { cn } from '@/lib/utils';
import { getCurrentWorkspace } from '@/lib/workspaces';

export const metadata: Metadata = {
  title: `${t.budgets.title} · ${t.app.name}`,
};

const MONTH_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function monthLabel(month: string): string {
  const label = MONTH_FORMATTER.format(monthStart(month));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

const BAR_CLASS: Record<BudgetState, string> = {
  ok: 'bg-emerald-500',
  warning: 'bg-amber-500',
  over: 'bg-red-500',
};

const BADGE_CLASS: Record<BudgetState, string> = {
  ok: 'text-emerald-700 dark:text-emerald-400',
  warning: 'text-amber-700 dark:text-amber-400',
  over: 'text-red-700 dark:text-red-400',
};

interface BudgetRow {
  id: string;
  categoryId: string;
  name: string;
  icon: string | null;
  color: string | null;
  limitCents: number;
  spentCents: number;
  state: BudgetState;
  percent: number;
}

export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const { mes } = await searchParams;

  const workspace = await getCurrentWorkspace();
  if (!workspace) return null;

  const month =
    mes && monthKeyParam.safeParse(mes).success
      ? mes
      : monthKey(calendarToday(workspace.timezone));

  const [budgets, categories, expenseSums] = await Promise.all([
    db.budget.findMany({ where: { workspaceId: workspace.id, month } }),
    db.category.findMany({
      where: { workspaceId: workspace.id, kind: 'EXPENSE' },
    }),
    // PENDING and CLEARED both count toward the budget (SPEC 3.5); the
    // status enum has no other value, so no status filter is needed.
    db.transaction.groupBy({
      by: ['categoryId'],
      where: {
        workspaceId: workspace.id,
        type: 'EXPENSE',
        categoryId: { not: null },
        date: {
          gte: monthStart(month),
          lt: monthStart(shiftMonthKey(month, 1)),
        },
      },
      _sum: { amountCents: true },
    }),
  ]);

  const spent = spentPerCategory(
    categories,
    expenseSums.map((sum) => ({
      categoryId: sum.categoryId!,
      amountCents: sum._sum.amountCents ?? 0,
    })),
  );

  const categoryById = new Map(categories.map((c) => [c.id, c]));
  function displayName(categoryId: string): string {
    const category = categoryById.get(categoryId);
    if (!category) return '';
    const parent = category.parentId
      ? categoryById.get(category.parentId)
      : undefined;
    return parent ? `${parent.name} › ${category.name}` : category.name;
  }

  const rows: BudgetRow[] = budgets
    .map((budget) => {
      const category = categoryById.get(budget.categoryId);
      const spentCents = spent.get(budget.categoryId) ?? 0;
      return {
        id: budget.id,
        categoryId: budget.categoryId,
        name: displayName(budget.categoryId),
        icon: category?.icon ?? null,
        color: category?.color ?? null,
        limitCents: budget.limitCents,
        spentCents,
        state: budgetState(spentCents, budget.limitCents),
        percent: budgetPercent(spentCents, budget.limitCents),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  const budgetedIds = new Set(budgets.map((budget) => budget.categoryId));
  const options: BudgetCategoryOption[] = categories
    .filter((category) => !category.archived && !budgetedIds.has(category.id))
    .map((category) => ({ id: category.id, name: displayName(category.id) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  const totalLimit = rows.reduce((sum, row) => sum + row.limitCents, 0);
  const totalSpent = rows.reduce((sum, row) => sum + row.spentCents, 0);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t.budgets.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.budgets.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <CopyPreviousMonthButton workspaceId={workspace.id} month={month} />
          <NewBudgetButton
            workspaceId={workspace.id}
            month={month}
            options={options}
          />
        </div>
      </header>

      <div className="flex items-center justify-center gap-2">
        <Link
          href={`/orcamentos?mes=${shiftMonthKey(month, -1)}`}
          aria-label={t.budgets.previousMonth}
          className={cn(buttonVariants({ variant: 'outline', size: 'icon-sm' }))}
        >
          <ChevronLeft aria-hidden />
        </Link>
        <span className="min-w-44 text-center text-sm font-medium">
          {monthLabel(month)}
        </span>
        <Link
          href={`/orcamentos?mes=${shiftMonthKey(month, 1)}`}
          aria-label={t.budgets.nextMonth}
          className={cn(buttonVariants({ variant: 'outline', size: 'icon-sm' }))}
        >
          <ChevronRight aria-hidden />
        </Link>
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t.budgets.empty}
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="grid grid-cols-3 gap-4 py-4 text-center">
              <div>
                <p className="text-xs text-muted-foreground">
                  {t.budgets.totals.budgeted}
                </p>
                <p className="mt-1 text-sm font-semibold sm:text-base">
                  {formatCents(totalLimit)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  {t.budgets.totals.spent}
                </p>
                <p className="mt-1 text-sm font-semibold sm:text-base">
                  {formatCents(totalSpent)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  {t.budgets.totals.remaining}
                </p>
                <p className="mt-1 text-sm font-semibold sm:text-base">
                  {formatCents(totalLimit - totalSpent)}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="py-1">
              <ul className="flex flex-col divide-y divide-border/60">
                {rows.map((row) => (
                  <BudgetLine
                    key={row.id}
                    row={row}
                    workspaceId={workspace.id}
                    month={month}
                  />
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function BudgetLine({
  row,
  workspaceId,
  month,
}: {
  row: BudgetRow;
  workspaceId: string;
  month: string;
}) {
  const formValues: BudgetFormValues = {
    id: row.id,
    categoryId: row.categoryId,
    categoryName: row.name,
    amount: formatCentsPlain(row.limitCents),
  };
  const remainingCents = row.limitCents - row.spentCents;

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
          <CategoryIcon name={row.icon} color={row.color} />
          <span className="truncate">{row.name}</span>
          <span
            className={cn(
              'rounded border px-1 py-px text-[10px] font-medium',
              BADGE_CLASS[row.state],
            )}
          >
            {t.budgets.states[row.state]}
          </span>
        </span>
        <BudgetRowActions
          workspaceId={workspaceId}
          month={month}
          budget={formValues}
        />
      </div>
      <div
        role="progressbar"
        aria-label={t.budgets.progressLabel(row.name)}
        aria-valuenow={Math.min(row.percent, 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`${row.percent}%`}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn('h-full rounded-full', BAR_CLASS[row.state])}
          style={{ width: `${Math.min(row.percent, 100)}%` }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs text-muted-foreground">
        <span>
          {t.budgets.spentOf(
            formatCents(row.spentCents),
            formatCents(row.limitCents),
          )}{' '}
          · {row.percent}%
        </span>
        <span className={cn(row.state === 'over' && BADGE_CLASS.over)}>
          {row.state === 'over'
            ? t.budgets.overBy(formatCents(-remainingCents))
            : t.budgets.remaining(formatCents(remainingCents))}
        </span>
      </div>
    </li>
  );
}
