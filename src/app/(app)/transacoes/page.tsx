import type { Metadata } from 'next';
import Link from 'next/link';

import { CategoryIcon } from '@/components/category-icon';
import {
  NewTransactionButton,
  TransactionRowActions,
} from '@/components/transactions/transaction-actions';
import type { TransactionFormValues } from '@/components/transactions/transaction-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import type { Prisma } from '@/generated/prisma/client';
import { t } from '@/i18n/pt-BR';
import { db } from '@/lib/db';
import { periodTotals } from '@/lib/domain/balances';
import { formatCents, formatCentsPlain } from '@/lib/money';
import { loadPickerData } from '@/lib/picker-data';
import { getCurrentWorkspace, listUserWorkspaces } from '@/lib/workspaces';

export const metadata: Metadata = {
  title: `${t.transactions.title} · ${t.app.name}`,
};

const PAGE_SIZE = 50;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_FORMATTER = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

interface Filters {
  de: string;
  ate: string;
  conta: string;
  categoria: string;
  tipo: string;
  q: string;
  pagina: number;
}

function currentMonthBounds(): { from: string; to: string } {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    from: from.toLocaleDateString('en-CA'),
    to: to.toLocaleDateString('en-CA'),
  };
}

function filterHref(filters: Filters, page: number): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (key !== 'pagina' && value) params.set(key, String(value));
  }
  if (page > 1) params.set('pagina', String(page));
  const query = params.toString();
  return query ? `/transacoes?${query}` : '/transacoes';
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const workspace = await getCurrentWorkspace();
  if (!workspace) return null;

  const bounds = currentMonthBounds();
  const filters: Filters = {
    de: DATE_RE.test(params.de ?? '') ? params.de! : bounds.from,
    ate: DATE_RE.test(params.ate ?? '') ? params.ate! : bounds.to,
    conta: params.conta ?? '',
    categoria: params.categoria ?? '',
    tipo: ['INCOME', 'EXPENSE', 'TRANSFER'].includes(params.tipo ?? '')
      ? params.tipo!
      : '',
    q: params.q ?? '',
    pagina: Math.max(1, Number(params.pagina) || 1),
  };

  const where: Prisma.TransactionWhereInput = {
    workspaceId: workspace.id,
    date: {
      gte: new Date(`${filters.de}T00:00:00.000Z`),
      lte: new Date(`${filters.ate}T00:00:00.000Z`),
    },
    ...(filters.conta && { accountId: filters.conta }),
    ...(filters.categoria && { categoryId: filters.categoria }),
    ...(filters.tipo && {
      type: filters.tipo as 'INCOME' | 'EXPENSE' | 'TRANSFER',
    }),
    ...(filters.q && {
      description: { contains: filters.q, mode: 'insensitive' as const },
    }),
  };

  const [transactions, count, sums, pickers, userWorkspaces] =
    await Promise.all([
      db.transaction.findMany({
        where,
        include: {
          category: { select: { name: true, icon: true, color: true } },
          account: { select: { name: true } },
        },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: (filters.pagina - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      db.transaction.count({ where }),
      db.transaction.groupBy({
        by: ['type'],
        where,
        _sum: { amountCents: true },
      }),
      loadPickerData(workspace.id),
      listUserWorkspaces(),
    ]);
  const workspaceOptions = userWorkspaces.map(({ id, name }) => ({
    id,
    name,
  }));

  // Totals over the WHOLE filtered set (not just the page); transfers ignored.
  const totals = periodTotals(
    sums.map((row) => ({
      type: row.type,
      amountCents: row._sum.amountCents ?? 0,
    })),
  );

  // Transfers: resolve both legs so the edit dialog knows from/to accounts.
  const groupIds = [
    ...new Set(
      transactions
        .map((transaction) => transaction.transferGroupId)
        .filter((id): id is string => !!id),
    ),
  ];
  // No workspace filter: cross-workspace transfers keep one leg elsewhere
  // (the user necessarily has access to both sides).
  const legs = groupIds.length
    ? await db.transaction.findMany({
        where: { transferGroupId: { in: groupIds } },
        select: {
          transferGroupId: true,
          accountId: true,
          amountCents: true,
          workspaceId: true,
        },
      })
    : [];
  const transferAccounts = new Map<
    string,
    { from: string; to: string; workspaces: Set<string> }
  >();
  for (const leg of legs) {
    const entry = transferAccounts.get(leg.transferGroupId!) ?? {
      from: '',
      to: '',
      workspaces: new Set<string>(),
    };
    if (leg.amountCents < 0) entry.from = leg.accountId;
    else entry.to = leg.accountId;
    entry.workspaces.add(leg.workspaceId);
    transferAccounts.set(leg.transferGroupId!, entry);
  }

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t.transactions.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.transactions.quickCreateHint}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/transacoes/fixas" />}
          >
            {t.transactions.fixasLink}
          </Button>
          <NewTransactionButton
            workspaceId={workspace.id}
            accounts={pickers.accounts}
            categories={pickers.categories}
            workspaces={workspaceOptions}
          />
        </div>
      </header>

      <Card>
        <CardContent>
          <form
            method="get"
            className="grid grid-cols-2 items-end gap-3 md:grid-cols-3 lg:grid-cols-6"
          >
            <label className="flex flex-col gap-1 text-xs font-medium">
              {t.transactions.filters.from}
              <Input type="date" name="de" defaultValue={filters.de} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              {t.transactions.filters.to}
              <Input type="date" name="ate" defaultValue={filters.ate} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              {t.transactions.filters.account}
              <NativeSelect name="conta" defaultValue={filters.conta}>
                <option value="">{t.transactions.filters.allFeminine}</option>
                {pickers.accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              {t.transactions.filters.category}
              <NativeSelect name="categoria" defaultValue={filters.categoria}>
                <option value="">{t.transactions.filters.allFeminine}</option>
                {pickers.categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.parentId ? `— ${category.name}` : category.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              {t.transactions.filters.type}
              <NativeSelect name="tipo" defaultValue={filters.tipo}>
                <option value="">{t.transactions.filters.all}</option>
                {(['INCOME', 'EXPENSE', 'TRANSFER'] as const).map((type) => (
                  <option key={type} value={type}>
                    {t.transactions.types[type]}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <div className="col-span-2 flex items-end gap-2 md:col-span-3 lg:col-span-1">
              <Input
                type="search"
                name="q"
                placeholder={t.transactions.filters.search}
                defaultValue={filters.q}
              />
              <Button type="submit" variant="outline" size="sm">
                {t.transactions.filters.apply}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              {t.transactions.totals.income}
            </span>
            <span className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
              {formatCents(totals.incomeCents)}
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              {t.transactions.totals.expense}
            </span>
            <span className="font-semibold text-destructive tabular-nums">
              {formatCents(totals.expenseCents)}
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              {t.transactions.totals.net}
            </span>
            <span className="font-semibold tabular-nums">
              {formatCents(totals.netCents)}
            </span>
          </CardContent>
        </Card>
      </div>

      {transactions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.transactions.empty}</p>
      ) : (
        <Card>
          <CardContent className="flex flex-col divide-y divide-border/60 py-1">
            {transactions.map((transaction) => {
              const legAccounts = transaction.transferGroupId
                ? transferAccounts.get(transaction.transferGroupId)
                : undefined;
              const formValues: TransactionFormValues = {
                id: transaction.id,
                type: transaction.type,
                description: transaction.description,
                amount: formatCentsPlain(Math.abs(transaction.amountCents)),
                date: transaction.date.toISOString().slice(0, 10),
                cleared: transaction.status === 'CLEARED',
                notes: transaction.notes ?? '',
                tags: transaction.tags.join(', '),
                accountId: transaction.accountId,
                categoryId: transaction.categoryId ?? '',
                fromAccountId: legAccounts?.from ?? '',
                toAccountId: legAccounts?.to ?? '',
                installmentIndex: transaction.installmentIndex,
                installmentTotal: transaction.installmentTotal,
                crossWorkspace: (legAccounts?.workspaces.size ?? 0) > 1,
              };
              const signedCents =
                transaction.type === 'INCOME'
                  ? transaction.amountCents
                  : transaction.type === 'EXPENSE'
                    ? -transaction.amountCents
                    : transaction.amountCents;
              return (
                <div
                  key={transaction.id}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      <span className="truncate">
                        {transaction.description}
                      </span>
                      {transaction.status === 'PENDING' && (
                        <span className="rounded border px-1 py-px text-[10px] font-medium text-muted-foreground">
                          {t.transactions.status.PENDING}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      <span>{DATE_FORMATTER.format(transaction.date)}</span>
                      <span>·</span>
                      <span>{transaction.account.name}</span>
                      {transaction.category && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <CategoryIcon
                              name={transaction.category.icon}
                              color={transaction.category.color}
                              className="size-3 shrink-0"
                            />
                            {transaction.category.name}
                          </span>
                        </>
                      )}
                      {transaction.type === 'TRANSFER' && (
                        <>
                          <span>·</span>
                          <span>{t.transactions.types.TRANSFER}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        transaction.type === 'INCOME'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : transaction.type === 'EXPENSE'
                            ? 'text-destructive'
                            : 'text-muted-foreground'
                      }`}
                    >
                      {formatCents(signedCents)}
                    </span>
                    <TransactionRowActions
                      workspaceId={workspace.id}
                      transaction={formValues}
                      accounts={pickers.accounts}
                      categories={pickers.categories}
                      workspaces={workspaceOptions}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{t.transactions.totals.count(count)}</span>
        {totalPages > 1 && (
          <span className="flex items-center gap-2">
            {filters.pagina > 1 && (
              <Link
                href={filterHref(filters, filters.pagina - 1)}
                className="underline underline-offset-4 hover:text-foreground"
              >
                {t.transactions.pagination.previous}
              </Link>
            )}
            {t.transactions.pagination.page(filters.pagina, totalPages)}
            {filters.pagina < totalPages && (
              <Link
                href={filterHref(filters, filters.pagina + 1)}
                className="underline underline-offset-4 hover:text-foreground"
              >
                {t.transactions.pagination.next}
              </Link>
            )}
          </span>
        )}
      </div>
    </div>
  );
}
