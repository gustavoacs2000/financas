import type { Metadata } from 'next';
import Link from 'next/link';

import {
  AccountRowActions,
  NewAccountButton,
} from '@/components/accounts/account-actions';
import type { AccountFormValues } from '@/components/accounts/account-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { db } from '@/lib/db';
import { balanceDelta } from '@/lib/domain/balances';
import { formatCents, formatCentsPlain } from '@/lib/money';
import { getCurrentWorkspace } from '@/lib/workspaces';

export const metadata: Metadata = {
  title: `${t.accounts.title} · ${t.app.name}`,
};

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ arquivadas?: string }>;
}) {
  const { arquivadas } = await searchParams;
  const showArchived = arquivadas === '1';

  const workspace = await getCurrentWorkspace();
  if (!workspace) return null;

  const accounts = await db.account.findMany({
    where: {
      workspaceId: workspace.id,
      ...(showArchived ? {} : { archived: false }),
    },
    orderBy: [{ archived: 'asc' }, { createdAt: 'asc' }],
  });

  // Derived balances: initial + per-type sums (transfers are stored signed).
  const sums = await db.transaction.groupBy({
    by: ['accountId', 'type'],
    where: { workspaceId: workspace.id },
    _sum: { amountCents: true },
  });
  const balances = new Map<string, number>(
    accounts.map((account) => [account.id, account.initialBalanceCents]),
  );
  for (const row of sums) {
    const current = balances.get(row.accountId);
    if (current === undefined) continue;
    balances.set(
      row.accountId,
      current +
        balanceDelta({
          type: row.type,
          amountCents: row._sum.amountCents ?? 0,
        }),
    );
  }
  const totalCents = accounts
    .filter((account) => !account.archived)
    .reduce((sum, account) => sum + (balances.get(account.id) ?? 0), 0);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t.accounts.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.accounts.subtitle}
          </p>
        </div>
        <NewAccountButton workspaceId={workspace.id} />
      </header>

      <Card>
        <CardContent className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {t.accounts.totalBalance}
          </span>
          <span className="text-lg font-semibold tabular-nums">
            {formatCents(totalCents)}
          </span>
        </CardContent>
      </Card>

      {accounts.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.accounts.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {accounts.map((account) => {
            const balance = balances.get(account.id) ?? 0;
            const formValues: AccountFormValues = {
              id: account.id,
              name: account.name,
              type: account.type,
              initialBalance: formatCentsPlain(account.initialBalanceCents),
              closingDay: String(account.closingDay ?? 1),
              dueDay: String(account.dueDay ?? 10),
              limit:
                account.limitCents != null
                  ? formatCentsPlain(account.limitCents)
                  : '',
            };
            return (
              <li key={account.id}>
                <Card>
                  <CardContent className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium">
                        <span className="truncate">{account.name}</span>
                        {account.archived && (
                          <span className="rounded border px-1 py-px text-[10px] font-medium text-muted-foreground">
                            {t.accounts.archived}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {t.accounts.types[account.type]}
                        {account.type === 'CREDIT_CARD' &&
                          account.closingDay != null &&
                          account.dueDay != null && (
                            <>
                              {' · '}
                              {t.accounts.form.closingDay.toLowerCase()}{' '}
                              {account.closingDay}
                              {' · '}
                              {t.accounts.form.dueDay.toLowerCase()}{' '}
                              {account.dueDay}
                              {' · '}
                              <Link
                                href={`/contas/${account.id}`}
                                className="underline underline-offset-4 hover:text-foreground"
                              >
                                {t.accounts.invoicesLink}
                              </Link>
                            </>
                          )}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span
                        className={`font-semibold tabular-nums ${
                          balance < 0 ? 'text-destructive' : ''
                        }`}
                      >
                        {formatCents(balance)}
                      </span>
                      <AccountRowActions
                        workspaceId={workspace.id}
                        account={formValues}
                        archived={account.archived}
                      />
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-sm">
        <Link
          href={showArchived ? '/contas' : '/contas?arquivadas=1'}
          className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {showArchived ? t.accounts.title : t.accounts.showArchived}
        </Link>
      </p>
    </div>
  );
}
