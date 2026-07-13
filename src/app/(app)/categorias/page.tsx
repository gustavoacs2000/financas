import type { Metadata } from 'next';
import Link from 'next/link';

import {
  CategoryRowActions,
  NewCategoryButton,
} from '@/components/categories/category-actions';
import type {
  CategoryFormValues,
  CategoryOption,
} from '@/components/categories/category-dialog';
import { CategoryIcon } from '@/components/category-icon';
import { Card, CardContent } from '@/components/ui/card';
import type { CategoryKind } from '@/generated/prisma/enums';
import { t } from '@/i18n/pt-BR';
import { db } from '@/lib/db';
import { getCurrentWorkspace } from '@/lib/workspaces';

export const metadata: Metadata = {
  title: `${t.categories.title} · ${t.app.name}`,
};

interface CategoryRow {
  id: string;
  name: string;
  kind: CategoryKind;
  parentId: string | null;
  icon: string | null;
  color: string | null;
  archived: boolean;
  hasChildren: boolean;
}

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ arquivadas?: string }>;
}) {
  const { arquivadas } = await searchParams;
  const showArchived = arquivadas === '1';

  const workspace = await getCurrentWorkspace();
  if (!workspace) return null;

  const categories = await db.category.findMany({
    where: { workspaceId: workspace.id },
    include: { _count: { select: { children: true } } },
    orderBy: [{ name: 'asc' }],
  });

  const rows: CategoryRow[] = categories.map((category) => ({
    id: category.id,
    name: category.name,
    kind: category.kind,
    parentId: category.parentId,
    icon: category.icon,
    color: category.color,
    archived: category.archived,
    hasChildren: category._count.children > 0,
  }));
  const visible = showArchived ? rows : rows.filter((row) => !row.archived);

  const parents: CategoryOption[] = rows
    .filter((row) => !row.parentId && !row.archived)
    .map(({ id, name, kind, parentId }) => ({ id, name, kind, parentId }));

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t.categories.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.categories.subtitle}
          </p>
        </div>
        <NewCategoryButton workspaceId={workspace.id} parents={parents} />
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {(['EXPENSE', 'INCOME'] as const).map((kind) => (
          <CategoryTree
            key={kind}
            kind={kind}
            rows={visible}
            allRows={rows}
            parents={parents}
            workspaceId={workspace.id}
          />
        ))}
      </div>

      <p className="text-sm">
        <Link
          href={showArchived ? '/categorias' : '/categorias?arquivadas=1'}
          className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {showArchived ? t.categories.title : t.categories.showArchived}
        </Link>
      </p>
    </div>
  );
}

function CategoryTree({
  kind,
  rows,
  allRows,
  parents,
  workspaceId,
}: {
  kind: CategoryKind;
  rows: CategoryRow[];
  allRows: CategoryRow[];
  parents: CategoryOption[];
  workspaceId: string;
}) {
  const ofKind = rows.filter((row) => row.kind === kind);
  const topLevel = ofKind.filter((row) => !row.parentId);

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold text-muted-foreground">
        {kind === 'INCOME' ? t.categories.income : t.categories.expense}
      </h2>
      <Card>
        <CardContent className="flex flex-col divide-y divide-border/60 py-1">
          {topLevel.map((parent) => (
            <div key={parent.id} className="flex flex-col py-1">
              <CategoryLine
                row={parent}
                allRows={allRows}
                parents={parents}
                workspaceId={workspaceId}
              />
              {ofKind
                .filter((row) => row.parentId === parent.id)
                .map((child) => (
                  <div key={child.id} className="pl-6">
                    <CategoryLine
                      row={child}
                      allRows={allRows}
                      parents={parents}
                      workspaceId={workspaceId}
                    />
                  </div>
                ))}
            </div>
          ))}
        </CardContent>
      </Card>
    </section>
  );
}

function CategoryLine({
  row,
  allRows,
  parents,
  workspaceId,
}: {
  row: CategoryRow;
  allRows: CategoryRow[];
  parents: CategoryOption[];
  workspaceId: string;
}) {
  const formValues: CategoryFormValues = {
    id: row.id,
    name: row.name,
    kind: row.kind,
    parentId: row.parentId ?? '',
    icon: row.icon ?? '',
    color: row.color ?? '',
    hasChildren: row.hasChildren,
  };
  // Valid merge targets: same kind, not itself, not its own child; a parent
  // with children can only merge into another top-level category.
  const mergeTargets: CategoryOption[] = allRows
    .filter(
      (candidate) =>
        candidate.kind === row.kind &&
        candidate.id !== row.id &&
        candidate.parentId !== row.id &&
        !candidate.archived &&
        (!row.hasChildren || !candidate.parentId),
    )
    .map(({ id, name, kind, parentId }) => ({ id, name, kind, parentId }));

  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <span className="flex min-w-0 items-center gap-2 text-sm">
        <CategoryIcon name={row.icon} color={row.color} />
        <span className="truncate">{row.name}</span>
        {row.archived && (
          <span className="rounded border px-1 py-px text-[10px] font-medium text-muted-foreground">
            {t.categories.archived}
          </span>
        )}
      </span>
      <CategoryRowActions
        workspaceId={workspaceId}
        category={formValues}
        parents={parents}
        mergeTargets={mergeTargets}
        archived={row.archived}
      />
    </div>
  );
}
