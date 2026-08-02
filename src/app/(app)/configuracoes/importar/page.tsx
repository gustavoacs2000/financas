import type { Metadata } from 'next';
import Link from 'next/link';

import { ImportWizard } from '@/components/imports/import-wizard';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { loadPickerData } from '@/lib/picker-data';
import { cn } from '@/lib/utils';
import { getCurrentWorkspace } from '@/lib/workspaces';

export const metadata: Metadata = {
  title: `${t.imports.title} · ${t.app.name}`,
};

export default async function ImportPage() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) return null;

  const { accounts, categories } = await loadPickerData(workspace.id);
  const byId = new Map(categories.map((category) => [category.id, category]));
  // Subcategories display as "Pai › Filha" so the flat select stays readable.
  const options = categories
    .map((category) => {
      const parent = category.parentId ? byId.get(category.parentId) : null;
      return {
        id: category.id,
        name: parent ? `${parent.name} › ${category.name}` : category.name,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t.imports.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.imports.subtitle}
          </p>
        </div>
        <Link
          href="/configuracoes"
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
        >
          {t.imports.back}
        </Link>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>{t.imports.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <ImportWizard
            workspaceId={workspace.id}
            accounts={accounts}
            categories={options}
          />
        </CardContent>
      </Card>
    </div>
  );
}
