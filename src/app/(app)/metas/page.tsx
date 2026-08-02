import type { Metadata } from 'next';
import Link from 'next/link';

import {
  DeleteContributionButton,
  GoalActions,
  NewGoalButton,
} from '@/components/goals/goal-actions';
import type { GoalFormValues } from '@/components/goals/goal-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { db } from '@/lib/db';
import { calendarToday } from '@/lib/domain/dates';
import { projectGoal } from '@/lib/domain/goals';
import { formatCents, formatCentsPlain } from '@/lib/money';
import { getCurrentWorkspace } from '@/lib/workspaces';

export const metadata: Metadata = {
  title: `${t.goals.title} · ${t.app.name}`,
};

const DATE_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'UTC',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

function inputDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export default async function GoalsPage({
  searchParams,
}: {
  searchParams: Promise<{ arquivadas?: string }>;
}) {
  const { arquivadas } = await searchParams;
  const showArchived = arquivadas === '1';
  const workspace = await getCurrentWorkspace();
  if (!workspace) return null;

  const today = calendarToday(workspace.timezone);
  const goals = await db.goal.findMany({
    where: {
      workspaceId: workspace.id,
      ...(showArchived ? {} : { archived: false }),
    },
    include: { contributions: { orderBy: { date: 'desc' } } },
    orderBy: [{ archived: 'asc' }, { deadline: 'asc' }],
  });

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t.goals.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.goals.subtitle}
          </p>
        </div>
        <NewGoalButton workspaceId={workspace.id} />
      </header>

      {goals.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t.goals.empty}
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {goals.map((goal) => {
            const projection = projectGoal(
              goal.targetCents,
              goal.contributions,
              today,
            );
            const formValues: GoalFormValues = {
              id: goal.id,
              name: goal.name,
              target: formatCentsPlain(goal.targetCents),
              deadline: inputDate(goal.deadline),
            };
            const projectionIsLate =
              projection.projectedDate != null &&
              projection.projectedDate > goal.deadline;

            return (
              <li key={goal.id}>
                <Card className="h-full">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <CardTitle className="flex flex-wrap items-center gap-2">
                          <span className="truncate">{goal.name}</span>
                          {goal.archived && (
                            <span className="rounded border px-1 py-px text-[10px] font-medium text-muted-foreground">
                              {t.goals.archived}
                            </span>
                          )}
                          {projection.progressPercent === 100 && (
                            <span className="rounded border border-emerald-500/30 px-1 py-px text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                              {t.goals.completed}
                            </span>
                          )}
                        </CardTitle>
                      </div>
                      <GoalActions
                        workspaceId={workspace.id}
                        goal={formValues}
                        archived={goal.archived}
                        defaultDate={inputDate(today)}
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    <div>
                      <div
                        role="progressbar"
                        aria-label={t.goals.progressLabel(goal.name)}
                        aria-valuenow={projection.progressPercent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-2 overflow-hidden rounded-full bg-muted"
                      >
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${projection.progressPercent}%` }}
                        />
                      </div>
                      <p className="mt-1 text-right text-xs font-medium tabular-nums">
                        {projection.progressPercent}%
                      </p>
                    </div>

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t.goals.contributed}
                        </dt>
                        <dd className="font-semibold tabular-nums">
                          {formatCents(projection.contributedCents)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t.goals.target}
                        </dt>
                        <dd className="font-semibold tabular-nums">
                          {formatCents(goal.targetCents)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t.goals.remaining}
                        </dt>
                        <dd className="font-medium tabular-nums">
                          {formatCents(projection.remainingCents)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t.goals.deadline}
                        </dt>
                        <dd className="font-medium">
                          {DATE_FORMATTER.format(goal.deadline)}
                        </dd>
                      </div>
                    </dl>

                    <div className="rounded-lg bg-muted/60 p-3 text-xs">
                      <p className="text-muted-foreground">
                        {t.goals.averagePace}
                      </p>
                      <p className="mt-0.5 font-medium tabular-nums">
                        {formatCents(projection.averageMonthlyCents)}
                      </p>
                      <p className="mt-2 text-muted-foreground">
                        {t.goals.projection}
                      </p>
                      <p
                        className={`mt-0.5 font-medium ${
                          projectionIsLate
                            ? 'text-amber-700 dark:text-amber-400'
                            : ''
                        }`}
                      >
                        {projection.projectedDate
                          ? DATE_FORMATTER.format(projection.projectedDate)
                          : t.goals.noProjection}
                        {projectionIsLate && ` · ${t.goals.lateProjection}`}
                      </p>
                    </div>

                    <details className="border-t pt-3 text-sm">
                      <summary className="cursor-pointer font-medium">
                        {t.goals.contribution.history} (
                        {goal.contributions.length})
                      </summary>
                      {goal.contributions.length === 0 ? (
                        <p className="mt-2 text-xs text-muted-foreground">
                          {t.goals.contribution.empty}
                        </p>
                      ) : (
                        <ul className="mt-2 divide-y">
                          {goal.contributions.map((contribution) => (
                            <li
                              key={contribution.id}
                              className="flex items-center justify-between gap-2 py-1.5"
                            >
                              <span className="text-xs text-muted-foreground">
                                {DATE_FORMATTER.format(contribution.date)}
                              </span>
                              <span className="ml-auto text-xs font-medium tabular-nums">
                                {formatCents(contribution.amountCents)}
                              </span>
                              <DeleteContributionButton
                                workspaceId={workspace.id}
                                goalId={goal.id}
                                contributionId={contribution.id}
                              />
                            </li>
                          ))}
                        </ul>
                      )}
                    </details>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-sm">
        <Link
          href={showArchived ? '/metas' : '/metas?arquivadas=1'}
          className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {showArchived ? t.goals.hideArchived : t.goals.showArchived}
        </Link>
      </p>
    </div>
  );
}
