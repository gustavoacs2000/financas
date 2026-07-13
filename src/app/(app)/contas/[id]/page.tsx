import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { PayInvoiceButton } from '@/components/invoices/pay-invoice-button';
import { Card, CardContent } from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { db } from '@/lib/db';
import { balanceDelta } from '@/lib/domain/balances';
import { formatCents, formatCentsPlain } from '@/lib/money';
import { getCurrentWorkspace } from '@/lib/workspaces';

export const metadata: Metadata = {
  title: `${t.invoices.title} · ${t.app.name}`,
};

const DATE_FORMATTER = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const MONTH_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function monthLabel(referenceMonth: string): string {
  const label = MONTH_FORMATTER.format(
    new Date(`${referenceMonth}-01T00:00:00.000Z`),
  );
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default async function CardInvoicesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workspace = await getCurrentWorkspace();
  if (!workspace) return null;

  const account = await db.account.findFirst({
    where: { id, workspaceId: workspace.id },
  });
  if (!account || account.type !== 'CREDIT_CARD') redirect('/contas');

  const [invoices, bankAccounts] = await Promise.all([
    db.invoice.findMany({
      where: { accountId: account.id },
      include: {
        transactions: {
          select: {
            id: true,
            description: true,
            date: true,
            type: true,
            amountCents: true,
            status: true,
          },
          orderBy: { date: 'asc' },
        },
      },
      orderBy: { referenceMonth: 'desc' },
    }),
    db.account.findMany({
      where: {
        workspaceId: workspace.id,
        archived: false,
        type: { not: 'CREDIT_CARD' },
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true },
    }),
  ]);

  const today = new Date(
    `${new Date().toLocaleDateString('en-CA')}T00:00:00.000Z`,
  );

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {account.name}
        </h1>
        <p className="mt-1 flex flex-wrap gap-x-2 text-sm text-muted-foreground">
          <span>{t.accounts.types.CREDIT_CARD}</span>
          {account.limitCents != null && (
            <>
              <span>·</span>
              <span>
                {t.invoices.limit}: {formatCents(account.limitCents)}
              </span>
            </>
          )}
        </p>
      </header>

      {invoices.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.invoices.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {invoices.map((invoice) => {
            // Invoice total: expenses add, refunds subtract (derived).
            const totalCents = invoice.transactions.reduce(
              (sum, transaction) => sum - balanceDelta(transaction),
              0,
            );
            const status =
              invoice.status === 'PAID'
                ? 'PAID'
                : today.getTime() > invoice.closingDate.getTime()
                  ? 'CLOSED'
                  : 'OPEN';
            return (
              <li key={invoice.id}>
                <Card>
                  <CardContent className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="flex items-center gap-2 font-medium">
                          {monthLabel(invoice.referenceMonth)}
                          <span
                            className={`rounded border px-1 py-px text-[10px] font-medium ${
                              status === 'PAID'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : status === 'CLOSED'
                                  ? 'text-destructive'
                                  : 'text-muted-foreground'
                            }`}
                          >
                            {t.invoices.status[status]}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {t.invoices.closes}{' '}
                          {DATE_FORMATTER.format(invoice.closingDate)}
                          {' · '}
                          {t.invoices.due}{' '}
                          {DATE_FORMATTER.format(invoice.dueDate)}
                          {' · '}
                          {t.invoices.itemCount(invoice.transactions.length)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className="font-semibold tabular-nums">
                          {formatCents(totalCents)}
                        </span>
                        {status !== 'PAID' && totalCents > 0 && (
                          <PayInvoiceButton
                            workspaceId={workspace.id}
                            invoiceId={invoice.id}
                            defaultAmount={formatCentsPlain(totalCents)}
                            bankAccounts={bankAccounts}
                          />
                        )}
                      </div>
                    </div>
                    {invoice.transactions.length > 0 && (
                      <div className="flex flex-col divide-y divide-border/60 border-t pt-1">
                        {invoice.transactions.map((transaction) => (
                          <div
                            key={transaction.id}
                            className="flex items-center justify-between gap-3 py-1.5 text-sm"
                          >
                            <span className="min-w-0 truncate">
                              {transaction.description}
                            </span>
                            <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                              {DATE_FORMATTER.format(transaction.date)}
                              <span
                                className={`text-sm font-medium tabular-nums ${
                                  transaction.type === 'INCOME'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : ''
                                }`}
                              >
                                {formatCents(
                                  transaction.type === 'EXPENSE'
                                    ? transaction.amountCents
                                    : -transaction.amountCents,
                                )}
                              </span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-sm">
        <Link
          href="/contas"
          className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {t.invoices.back}
        </Link>
      </p>
    </div>
  );
}
