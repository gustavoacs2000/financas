import type { Metadata } from 'next';
import Link from 'next/link';

import { CategoryIcon } from '@/components/category-icon';
import {
  NewRecurrenceButton,
  RecurrenceRowActions,
} from '@/components/recurrences/recurrence-actions';
import type { RecurrenceFormValues } from '@/components/recurrences/recurrence-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { db } from '@/lib/db';
import { formatCents, formatCentsPlain } from '@/lib/money';
import { loadPickerData } from '@/lib/picker-data';
import { getCurrentWorkspace } from '@/lib/workspaces';

export const metadata: Metadata = {
  title: `${t.recurrences.title} · ${t.app.name}`,
};

const DATE_FORMATTER = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

export default async function RecurrencesPage() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) return null;

  const [recurrences, pickers] = await Promise.all([
    db.recurrence.findMany({
      where: { workspaceId: workspace.id },
      include: {
        account: { select: { name: true } },
        category: { select: { name: true, icon: true, color: true } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    loadPickerData(workspace.id),
  ]);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t.recurrences.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.recurrences.subtitle}
          </p>
        </div>
        <NewRecurrenceButton
          workspaceId={workspace.id}
          accounts={pickers.accounts}
          categories={pickers.categories}
        />
      </header>

      {recurrences.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.recurrences.empty}</p>
      ) : (
        <Card>
          <CardContent className="flex flex-col divide-y divide-border/60 py-1">
            {recurrences.map((recurrence) => {
              const ended =
                recurrence.endDate &&
                recurrence.nextRunDate.getTime() > recurrence.endDate.getTime();
              const formValues: RecurrenceFormValues = {
                id: recurrence.id,
                type: recurrence.type as 'INCOME' | 'EXPENSE',
                description: recurrence.description,
                amount: formatCentsPlain(recurrence.amountCents),
                accountId: recurrence.accountId,
                categoryId: recurrence.categoryId ?? '',
                frequency: recurrence.frequency,
                interval: String(recurrence.interval),
                startDate: recurrence.nextRunDate.toISOString().slice(0, 10),
                endDate: recurrence.endDate
                  ? recurrence.endDate.toISOString().slice(0, 10)
                  : '',
                notes: recurrence.notes ?? '',
              };
              return (
                <div
                  key={recurrence.id}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      <span className="truncate">{recurrence.description}</span>
                      {ended && (
                        <span className="rounded border px-1 py-px text-[10px] font-medium text-muted-foreground">
                          {t.recurrences.endedBadge}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      <span>
                        {t.recurrences.every(
                          recurrence.interval,
                          t.recurrences.frequency[recurrence.frequency],
                        )}
                      </span>
                      {!ended && (
                        <>
                          <span>·</span>
                          <span>
                            {t.recurrences.nextRun}:{' '}
                            {DATE_FORMATTER.format(recurrence.nextRunDate)}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span>{recurrence.account.name}</span>
                      {recurrence.category && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <CategoryIcon
                              name={recurrence.category.icon}
                              color={recurrence.category.color}
                              className="size-3 shrink-0"
                            />
                            {recurrence.category.name}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        recurrence.type === 'INCOME'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-destructive'
                      }`}
                    >
                      {formatCents(
                        recurrence.type === 'INCOME'
                          ? recurrence.amountCents
                          : -recurrence.amountCents,
                      )}
                    </span>
                    <RecurrenceRowActions
                      workspaceId={workspace.id}
                      recurrence={formValues}
                      accounts={pickers.accounts}
                      categories={pickers.categories}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <p className="text-sm">
        <Link
          href="/transacoes"
          className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {t.transactions.title}
        </Link>
      </p>
    </div>
  );
}
