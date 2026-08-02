import type { Metadata } from 'next';
import Link from 'next/link';

import { NewRuleButton, RuleRowActions } from '@/components/imports/rule-actions';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { db } from '@/lib/db';
import { loadPickerData } from '@/lib/picker-data';
import { cn } from '@/lib/utils';
import { getCurrentWorkspace } from '@/lib/workspaces';

export const metadata: Metadata = {
  title: `${t.rules.title} · ${t.app.name}`,
};

export default async function RulesPage() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) return null;

  const [{ categories }, rules] = await Promise.all([
    loadPickerData(workspace.id),
    db.importRule.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { pattern: 'asc' },
      select: { id: true, pattern: true, categoryId: true },
    }),
  ]);

  const byId = new Map(categories.map((category) => [category.id, category]));
  const options = categories
    .map((category) => {
      const parent = category.parentId ? byId.get(category.parentId) : null;
      return {
        id: category.id,
        name: parent ? `${parent.name} › ${category.name}` : category.name,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const nameById = new Map(options.map((option) => [option.id, option.name]));

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t.rules.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.rules.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/configuracoes"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            {t.imports.back}
          </Link>
          <NewRuleButton workspaceId={workspace.id} categories={options} />
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>{t.rules.title}</CardTitle>
        </CardHeader>
        <CardContent>
          {rules.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.rules.empty}</p>
          ) : (
            <ul className="divide-y">
              {rules.map((rule) => (
                <li
                  key={rule.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{rule.pattern}</p>
                    <p className="text-sm text-muted-foreground">
                      {nameById.get(rule.categoryId) ?? '—'}
                    </p>
                  </div>
                  <RuleRowActions
                    workspaceId={workspace.id}
                    categories={options}
                    rule={rule}
                  />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-muted-foreground">{t.rules.hint}</p>
        </CardContent>
      </Card>
    </div>
  );
}
