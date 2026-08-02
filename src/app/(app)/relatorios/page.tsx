import type { Metadata } from 'next';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { db } from '@/lib/db';
import { periodTotals } from '@/lib/domain/balances';
import {
  calendarToday,
  monthKey,
  monthStart,
  shiftMonthKey,
} from '@/lib/domain/dates';
import {
  cashFlowByMonth,
  consolidatedSnapshot,
  expenseTotalsByCategory,
  netWorthByMonth,
  type ReportTransaction,
} from '@/lib/domain/reports';
import { formatCents } from '@/lib/money';
import { cn } from '@/lib/utils';
import { getCurrentWorkspace, listUserWorkspaces } from '@/lib/workspaces';

export const metadata: Metadata = {
  title: `${t.reports.title} · ${t.app.name}`,
};

type ReportTab = 'fluxo' | 'categorias' | 'patrimonio' | 'consolidado';

const TABS: { id: ReportTab; label: string }[] = [
  { id: 'fluxo', label: t.reports.tabs.cashFlow },
  { id: 'categorias', label: t.reports.tabs.categories },
  { id: 'patrimonio', label: t.reports.tabs.netWorth },
  { id: 'consolidado', label: t.reports.tabs.consolidated },
];

const MONTH_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function monthLabel(month: string): string {
  return MONTH_FORMATTER.format(monthStart(month)).replace('.', '');
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string }>;
}) {
  const { aba } = await searchParams;
  const tab: ReportTab = TABS.some((item) => item.id === aba)
    ? (aba as ReportTab)
    : 'fluxo';

  const workspaces = await listUserWorkspaces();
  const workspace = await getCurrentWorkspace(workspaces);
  if (!workspace) return null;

  const currentMonth = monthKey(calendarToday(workspace.timezone));
  const months = Array.from({ length: 12 }, (_, index) =>
    shiftMonthKey(currentMonth, index - 11),
  );
  const rangeStart = monthStart(months[0]);
  const currentEnd = monthStart(shiftMonthKey(currentMonth, 1));

  const [accounts, transactions, categories] = await Promise.all([
    db.account.findMany({
      where: { workspaceId: workspace.id, archived: false },
      select: { id: true, workspaceId: true, initialBalanceCents: true },
    }),
    db.transaction.findMany({
      where: { workspaceId: workspace.id },
      select: {
        workspaceId: true,
        accountId: true,
        categoryId: true,
        type: true,
        amountCents: true,
        date: true,
        status: true,
        transferGroupId: true,
      },
      orderBy: { date: 'asc' },
    }),
    db.category.findMany({
      where: { workspaceId: workspace.id },
      select: { id: true, name: true, parentId: true },
    }),
  ]);

  const activeAccountIds = new Set(accounts.map((account) => account.id));
  const allTransactions: ReportTransaction[] = transactions.filter(
    (transaction) => activeAccountIds.has(transaction.accountId),
  );
  const realized = transactions.filter(
    (transaction) =>
      activeAccountIds.has(transaction.accountId) &&
      transaction.status === 'CLEARED',
  );
  const realizedInRange: ReportTransaction[] = realized.filter(
    (transaction) => transaction.date >= rangeStart,
  );
  const cashFlow = cashFlowByMonth(realizedInRange, months);
  const netWorth = netWorthByMonth(accounts, allTransactions, months);

  let consolidated: Awaited<ReturnType<typeof loadConsolidated>> | null = null;
  if (tab === 'consolidado') {
    consolidated = await loadConsolidated(
      workspaces.map((item) => item.id),
      rangeStart,
      currentEnd,
    );
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t.reports.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.reports.subtitle}
        </p>
      </header>

      <nav className="flex flex-wrap gap-1" aria-label={t.reports.title}>
        {TABS.map((item) => (
          <Link
            key={item.id}
            href={`/relatorios?aba=${item.id}`}
            className={cn(
              buttonVariants({
                variant: tab === item.id ? 'secondary' : 'ghost',
              }),
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {tab === 'fluxo' && <CashFlowReport rows={cashFlow} />}
      {tab === 'categorias' && (
        <CategoriesReport
          categories={categories}
          transactions={realizedInRange}
        />
      )}
      {tab === 'patrimonio' && <NetWorthReport rows={netWorth} />}
      {tab === 'consolidado' && consolidated && (
        <ConsolidatedReport data={consolidated} workspaces={workspaces} />
      )}
    </div>
  );
}

function CashFlowReport({
  rows,
}: {
  rows: ReturnType<typeof cashFlowByMonth>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.reports.tabs.cashFlow}</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="pb-2 font-medium">{t.reports.month}</th>
              <th className="pb-2 text-right font-medium">
                {t.reports.income}
              </th>
              <th className="pb-2 text-right font-medium">
                {t.reports.expense}
              </th>
              <th className="pb-2 text-right font-medium">{t.reports.net}</th>
              <th className="pb-2 text-right font-medium">
                {t.reports.change}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row, index) => {
              const previous = rows[index - 1]?.netCents;
              const change =
                previous == null || previous === 0
                  ? null
                  : Math.round(
                      ((row.netCents - previous) / Math.abs(previous)) * 100,
                    );
              return (
                <tr key={row.month}>
                  <td className="py-2 capitalize">{monthLabel(row.month)}</td>
                  <td className="py-2 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCents(row.incomeCents)}
                  </td>
                  <td className="py-2 text-right tabular-nums text-red-700 dark:text-red-400">
                    {formatCents(row.expenseCents)}
                  </td>
                  <td
                    className={cn(
                      'py-2 text-right font-medium tabular-nums',
                      row.netCents < 0 && 'text-destructive',
                    )}
                  >
                    {formatCents(row.netCents)}
                  </td>
                  <td className="py-2 text-right text-xs tabular-nums text-muted-foreground">
                    {change == null
                      ? '—'
                      : `${change > 0 ? '+' : ''}${change}%`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function CategoriesReport({
  categories,
  transactions,
}: {
  categories: { id: string; name: string; parentId: string | null }[];
  transactions: readonly ReportTransaction[];
}) {
  const totals = expenseTotalsByCategory(transactions);
  const categoryById = new Map(
    categories.map((category) => [category.id, category]),
  );
  const rows = [...totals]
    .map(([categoryId, amountCents]) => {
      const category = categoryById.get(categoryId);
      const parent = category?.parentId
        ? categoryById.get(category.parentId)
        : null;
      return {
        categoryId,
        name: parent
          ? `${parent.name} › ${category?.name}`
          : (category?.name ?? t.dashboard.uncategorized),
        amountCents,
      };
    })
    .sort((a, b) => b.amountCents - a.amountCents);
  const total = rows.reduce((sum, row) => sum + row.amountCents, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.reports.tabs.categories}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.reports.empty}</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {rows.map((row) => {
              const share =
                total > 0 ? Math.round((row.amountCents / total) * 100) : 0;
              return (
                <li key={row.categoryId} className="py-3">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate">{row.name}</span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {formatCents(row.amountCents)} · {share}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function NetWorthReport({
  rows,
}: {
  rows: ReturnType<typeof netWorthByMonth>;
}) {
  const max = Math.max(1, ...rows.map((row) => Math.abs(row.balanceCents)));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.reports.tabs.netWorth}</CardTitle>
      </CardHeader>
      <CardContent>
        <div
          className="grid h-56 grid-cols-12 items-end gap-1"
          role="img"
          aria-label={t.reports.tabs.netWorth}
        >
          {rows.map((row) => (
            <div
              key={row.month}
              className="flex h-full min-w-0 flex-col justify-end gap-1"
            >
              <div className="flex flex-1 items-end justify-center">
                <span
                  className={cn(
                    'w-3 rounded-t',
                    row.balanceCents < 0 ? 'bg-red-500' : 'bg-blue-500',
                  )}
                  title={formatCents(row.balanceCents)}
                  style={{
                    height: `${Math.max(2, (Math.abs(row.balanceCents) / max) * 100)}%`,
                  }}
                />
              </div>
              <span className="truncate text-center text-[9px] text-muted-foreground">
                {monthLabel(row.month).split(' ')[0]}
              </span>
            </div>
          ))}
        </div>
        <ul className="mt-4 grid gap-2 border-t pt-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.slice(-6).map((row) => (
            <li key={row.month} className="flex justify-between gap-2 text-xs">
              <span className="capitalize text-muted-foreground">
                {monthLabel(row.month)}
              </span>
              <span className="font-medium tabular-nums">
                {formatCents(row.balanceCents)}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

async function loadConsolidated(
  workspaceIds: string[],
  rangeStart: Date,
  currentEnd: Date,
) {
  const [accounts, transactions] = await Promise.all([
    db.account.findMany({
      where: { workspaceId: { in: workspaceIds }, archived: false },
      select: { id: true, workspaceId: true, initialBalanceCents: true },
    }),
    db.transaction.findMany({
      where: { workspaceId: { in: workspaceIds } },
      select: {
        workspaceId: true,
        accountId: true,
        categoryId: true,
        type: true,
        amountCents: true,
        date: true,
        status: true,
        transferGroupId: true,
      },
    }),
  ]);
  const activeAccountIds = new Set(accounts.map((account) => account.id));
  const activeTransactions = transactions.filter((transaction) =>
    activeAccountIds.has(transaction.accountId),
  );
  const snapshot = consolidatedSnapshot(accounts, activeTransactions);
  const period = periodTotals(
    activeTransactions.filter(
      (transaction) =>
        transaction.status === 'CLEARED' &&
        transaction.date >= rangeStart &&
        transaction.date < currentEnd,
    ),
  );
  return { snapshot, period };
}

function ConsolidatedReport({
  data,
  workspaces,
}: {
  data: Awaited<ReturnType<typeof loadConsolidated>>;
  workspaces: Awaited<ReturnType<typeof listUserWorkspaces>>;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {t.reports.consolidatedHint}
          </p>
        </CardContent>
      </Card>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ReportMetric
          label={t.reports.total}
          value={data.snapshot.balanceCents}
        />
        <ReportMetric
          label={t.reports.income}
          value={data.period.incomeCents}
          tone="positive"
        />
        <ReportMetric
          label={t.reports.expense}
          value={data.period.expenseCents}
          tone="negative"
        />
        <ReportMetric
          label={t.reports.net}
          value={data.period.netCents}
          tone={data.period.netCents < 0 ? 'negative' : 'positive'}
        />
      </section>
      <Card>
        <CardHeader>
          <CardTitle>{t.reports.workspace}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {workspaces.map((workspace) => (
              <li
                key={workspace.id}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <span>
                  {workspace.name}{' '}
                  <span className="text-xs text-muted-foreground">
                    ({t.workspace.types[workspace.type]})
                  </span>
                </span>
                <span className="font-medium tabular-nums">
                  {formatCents(
                    data.snapshot.workspaceBalances.get(workspace.id) ?? 0,
                  )}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function ReportMetric({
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
            'mt-1 text-lg font-semibold tabular-nums',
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
