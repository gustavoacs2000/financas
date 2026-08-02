import { AlertTriangle, ArrowRight } from 'lucide-react';
import Link from 'next/link';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { db } from '@/lib/db';
import { balanceDelta, periodTotals } from '@/lib/domain/balances';
import {
  budgetPercent,
  budgetState,
  spentPerCategory,
} from '@/lib/domain/budgets';
import {
  addDays,
  calendarToday,
  monthKey,
  monthStart,
  shiftMonthKey,
} from '@/lib/domain/dates';
import { projectGoal } from '@/lib/domain/goals';
import {
  cashFlowByMonth,
  expenseTotalsByCategory,
  type ReportTransaction,
} from '@/lib/domain/reports';
import { formatCents } from '@/lib/money';
import { cn } from '@/lib/utils';
import { getCurrentWorkspace } from '@/lib/workspaces';

const MONTH_SHORT = new Intl.DateTimeFormat('pt-BR', {
  month: 'short',
  timeZone: 'UTC',
});
const DATE_SHORT = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
});

export default async function DashboardPage() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) return null;

  const today = calendarToday(workspace.timezone);
  const currentMonth = monthKey(today);
  const currentStart = monthStart(currentMonth);
  const currentEnd = monthStart(shiftMonthKey(currentMonth, 1));
  const months = Array.from({ length: 12 }, (_, index) =>
    shiftMonthKey(currentMonth, index - 11),
  );
  const upcomingEnd = addDays(today, 30);

  const [accounts, transactions, categories, budgets, invoices, goals] =
    await Promise.all([
      db.account.findMany({
        where: { workspaceId: workspace.id, archived: false },
        select: { id: true, initialBalanceCents: true },
      }),
      db.transaction.findMany({
        where: { workspaceId: workspace.id },
        select: {
          id: true,
          workspaceId: true,
          accountId: true,
          categoryId: true,
          type: true,
          amountCents: true,
          date: true,
          status: true,
          description: true,
          transferGroupId: true,
        },
        orderBy: { date: 'asc' },
      }),
      db.category.findMany({
        where: { workspaceId: workspace.id },
        select: { id: true, name: true, parentId: true },
      }),
      db.budget.findMany({
        where: { workspaceId: workspace.id, month: currentMonth },
        include: { category: { select: { name: true } } },
      }),
      db.invoice.findMany({
        where: {
          account: { workspaceId: workspace.id },
          status: { not: 'PAID' },
          dueDate: { gte: today, lte: upcomingEnd },
        },
        include: {
          account: { select: { name: true } },
          transactions: { select: { type: true, amountCents: true } },
        },
        orderBy: { dueDate: 'asc' },
        take: 5,
      }),
      db.goal.findMany({
        where: { workspaceId: workspace.id, archived: false },
        include: { contributions: true },
        orderBy: { deadline: 'asc' },
        take: 4,
      }),
    ]);

  const activeAccountIds = new Set(accounts.map((account) => account.id));
  const reportTransactions: ReportTransaction[] = transactions.filter(
    (transaction) => activeAccountIds.has(transaction.accountId),
  );
  const realized: ReportTransaction[] = transactions.filter(
    (transaction) =>
      activeAccountIds.has(transaction.accountId) &&
      transaction.status === 'CLEARED',
  );
  const currentRealized = realized.filter(
    (transaction) =>
      transaction.date >= currentStart && transaction.date < currentEnd,
  );
  const totals = periodTotals(currentRealized);
  const totalBalance =
    accounts.reduce((sum, account) => sum + account.initialBalanceCents, 0) +
    reportTransactions.reduce(
      (sum, transaction) => sum + balanceDelta(transaction),
      0,
    );
  const cashFlow = cashFlowByMonth(
    realized.filter((transaction) => transaction.date >= monthStart(months[0])),
    months,
  );
  const cashFlowMax = Math.max(
    1,
    ...cashFlow.flatMap((row) => [row.incomeCents, row.expenseCents]),
  );

  const categoryById = new Map(
    categories.map((category) => [category.id, category]),
  );
  const categoryTotals = [...expenseTotalsByCategory(currentRealized)]
    .map(([categoryId, amountCents]) => ({
      categoryId,
      name: categoryById.get(categoryId)?.name ?? t.dashboard.uncategorized,
      amountCents,
    }))
    .sort((a, b) => b.amountCents - a.amountCents)
    .slice(0, 6);
  const categoryMax = Math.max(
    1,
    ...categoryTotals.map((row) => row.amountCents),
  );

  const expenseSums = new Map<string, number>();
  for (const transaction of reportTransactions) {
    if (
      transaction.type === 'EXPENSE' &&
      transaction.categoryId &&
      transaction.date >= currentStart &&
      transaction.date < currentEnd
    ) {
      expenseSums.set(
        transaction.categoryId,
        (expenseSums.get(transaction.categoryId) ?? 0) +
          transaction.amountCents,
      );
    }
  }
  const budgetSpending = spentPerCategory(
    categories,
    [...expenseSums].map(([categoryId, amountCents]) => ({
      categoryId,
      amountCents,
    })),
  );
  const budgetsAtRisk = budgets
    .map((budget) => {
      const spentCents = budgetSpending.get(budget.categoryId) ?? 0;
      return {
        ...budget,
        spentCents,
        percent: budgetPercent(spentCents, budget.limitCents),
        state: budgetState(spentCents, budget.limitCents),
      };
    })
    .filter((budget) => budget.state !== 'ok')
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 4);

  const upcomingTransactions = transactions
    .filter(
      (transaction) =>
        activeAccountIds.has(transaction.accountId) &&
        transaction.status === 'PENDING' &&
        transaction.type === 'EXPENSE' &&
        transaction.date >= today &&
        transaction.date <= upcomingEnd,
    )
    .slice(0, 5);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {workspace.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.dashboard.subtitle}
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label={t.dashboard.totalBalance} value={totalBalance} />
        <SummaryCard
          label={t.dashboard.monthIncome}
          value={totals.incomeCents}
          tone="positive"
        />
        <SummaryCard
          label={t.dashboard.monthExpense}
          value={totals.expenseCents}
          tone="negative"
        />
        <SummaryCard
          label={t.dashboard.monthNet}
          value={totals.netCents}
          tone={totals.netCents < 0 ? 'negative' : 'positive'}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>{t.dashboard.cashFlow}</CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className="grid h-52 grid-cols-12 items-end gap-1"
              role="img"
              aria-label={t.dashboard.cashFlow}
            >
              {cashFlow.map((row) => (
                <div
                  key={row.month}
                  className="flex h-full min-w-0 flex-col justify-end gap-1"
                >
                  <div className="flex flex-1 items-end justify-center gap-px">
                    <span
                      className="w-2 rounded-t bg-emerald-500"
                      title={`${t.reports.income}: ${formatCents(row.incomeCents)}`}
                      style={{
                        height: `${Math.max(2, (row.incomeCents / cashFlowMax) * 100)}%`,
                      }}
                    />
                    <span
                      className="w-2 rounded-t bg-red-500"
                      title={`${t.reports.expense}: ${formatCents(row.expenseCents)}`}
                      style={{
                        height: `${Math.max(2, (row.expenseCents / cashFlowMax) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="truncate text-center text-[9px] text-muted-foreground">
                    {MONTH_SHORT.format(monthStart(row.month)).replace('.', '')}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-sm bg-emerald-500" />
                {t.reports.income}
              </span>
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-sm bg-red-500" />
                {t.reports.expense}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t.dashboard.expenseCategories}</CardTitle>
          </CardHeader>
          <CardContent>
            {categoryTotals.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.dashboard.noData}
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {categoryTotals.map((row) => (
                  <li key={row.categoryId}>
                    <div className="flex justify-between gap-2 text-xs">
                      <span className="truncate">{row.name}</span>
                      <span className="shrink-0 tabular-nums">
                        {formatCents(row.amountCents)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: `${(row.amountCents / categoryMax) * 100}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <DashboardListCard
          title={t.dashboard.budgetsAtRisk}
          href="/orcamentos"
          empty={budgetsAtRisk.length === 0}
        >
          {budgetsAtRisk.map((budget) => (
            <li
              key={budget.id}
              className="flex items-center justify-between gap-2 py-2"
            >
              <span className="flex min-w-0 items-center gap-2">
                <AlertTriangle
                  className={cn(
                    'size-4 shrink-0',
                    budget.state === 'over' ? 'text-red-500' : 'text-amber-500',
                  )}
                  aria-hidden
                />
                <span className="truncate text-sm">{budget.category.name}</span>
              </span>
              <span className="text-xs font-semibold tabular-nums">
                {budget.percent}%
              </span>
            </li>
          ))}
        </DashboardListCard>

        <DashboardListCard
          title={t.dashboard.upcoming}
          href="/transacoes"
          empty={upcomingTransactions.length === 0 && invoices.length === 0}
        >
          {upcomingTransactions.map((transaction) => (
            <li
              key={transaction.id}
              className="flex items-center justify-between gap-2 py-2"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm">
                  {transaction.description}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {t.dashboard.pending} · {DATE_SHORT.format(transaction.date)}
                </span>
              </span>
              <span className="shrink-0 text-xs font-medium tabular-nums">
                {formatCents(transaction.amountCents)}
              </span>
            </li>
          ))}
          {invoices.map((invoice) => {
            const total = invoice.transactions.reduce(
              (sum, transaction) =>
                transaction.type === 'EXPENSE'
                  ? sum + transaction.amountCents
                  : sum,
              0,
            );
            return (
              <li
                key={invoice.id}
                className="flex items-center justify-between gap-2 py-2"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm">
                    {invoice.account.name}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {t.dashboard.invoice} · {DATE_SHORT.format(invoice.dueDate)}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-medium tabular-nums">
                  {formatCents(total)}
                </span>
              </li>
            );
          })}
        </DashboardListCard>

        <DashboardListCard
          title={t.dashboard.goals}
          href="/metas"
          empty={goals.length === 0}
        >
          {goals.map((goal) => {
            const projection = projectGoal(
              goal.targetCents,
              goal.contributions,
              today,
            );
            return (
              <li key={goal.id} className="py-2">
                <div className="flex justify-between gap-2 text-sm">
                  <span className="truncate">{goal.name}</span>
                  <span className="shrink-0 text-xs font-medium tabular-nums">
                    {projection.progressPercent}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${projection.progressPercent}%` }}
                  />
                </div>
              </li>
            );
          })}
        </DashboardListCard>
      </section>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: 'positive' | 'negative';
}) {
  return (
    <Card>
      <CardContent>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p
          className={cn(
            'mt-1 text-xl font-semibold tabular-nums',
            tone === 'positive' && 'text-emerald-700 dark:text-emerald-400',
            tone === 'negative' && 'text-red-700 dark:text-red-400',
          )}
        >
          {formatCents(value)}
        </p>
      </CardContent>
    </Card>
  );
}

function DashboardListCard({
  title,
  href,
  empty,
  children,
}: {
  title: string;
  href: string;
  empty: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>{title}</CardTitle>
          <Link
            href={href}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            {t.dashboard.seeAll}
            <ArrowRight className="size-3" aria-hidden />
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="text-sm text-muted-foreground">{t.dashboard.noData}</p>
        ) : (
          <ul className="divide-y">{children}</ul>
        )}
      </CardContent>
    </Card>
  );
}
