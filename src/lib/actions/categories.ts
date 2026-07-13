'use server';

import { revalidatePath } from 'next/cache';

import { t } from '@/i18n/pt-BR';
import { requireWorkspaceAccess } from '@/lib/authz';
import { db } from '@/lib/db';
import {
  categorySchema,
  mergeCategorySchema,
  type CategoryInput,
} from '@/lib/schemas/category';

export interface ActionResult {
  error?: string;
}

/** Validates the (optional) parent: same workspace, same kind, top-level. */
async function validateParent(
  workspaceId: string,
  data: CategoryInput,
): Promise<string | null | { error: string }> {
  if (!data.parentId) return null;
  const parent = await db.category.findFirst({
    where: { id: data.parentId, workspaceId },
  });
  if (!parent) return { error: t.categories.errors.notFound };
  if (parent.kind !== data.kind) {
    return { error: t.categories.errors.differentKind };
  }
  if (parent.parentId) return { error: t.categories.errors.parentDepth };
  return parent.id;
}

export async function createCategoryAction(
  workspaceId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };

  const parentId = await validateParent(workspaceId, parsed.data);
  if (parentId && typeof parentId === 'object') return parentId;

  await db.category.create({
    data: {
      workspaceId,
      name: parsed.data.name,
      kind: parsed.data.kind,
      parentId,
      icon: parsed.data.icon || null,
      color: parsed.data.color || null,
    },
  });
  revalidatePath('/', 'layout');
  return {};
}

export async function updateCategoryAction(
  workspaceId: string,
  categoryId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };

  const category = await db.category.findFirst({
    where: { id: categoryId, workspaceId },
    include: { _count: { select: { children: true } } },
  });
  if (!category) return { error: t.categories.errors.notFound };

  if (parsed.data.parentId === category.id) {
    return { error: t.categories.errors.sameCategory };
  }
  // A category that has subcategories must stay top-level (2-level tree).
  if (category._count.children > 0 && parsed.data.parentId) {
    return { error: t.categories.errors.parentDepth };
  }

  const parentId = await validateParent(workspaceId, parsed.data);
  if (parentId && typeof parentId === 'object') return parentId;

  await db.category.update({
    where: { id: category.id },
    data: {
      name: parsed.data.name,
      kind: parsed.data.kind,
      parentId,
      icon: parsed.data.icon || null,
      color: parsed.data.color || null,
    },
  });
  revalidatePath('/', 'layout');
  return {};
}

export async function setCategoryArchivedAction(
  workspaceId: string,
  categoryId: string,
  archived: boolean,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const category = await db.category.findFirst({
    where: { id: categoryId, workspaceId },
  });
  if (!category) return { error: t.categories.errors.notFound };

  // Archiving cascades to subcategories so they disappear from pickers too.
  await db.category.updateMany({
    where: {
      workspaceId,
      OR: [{ id: category.id }, { parentId: category.id }],
    },
    data: { archived },
  });
  revalidatePath('/', 'layout');
  return {};
}

export async function deleteCategoryAction(
  workspaceId: string,
  categoryId: string,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const category = await db.category.findFirst({
    where: { id: categoryId, workspaceId },
    include: {
      _count: { select: { children: true, transactions: true } },
    },
  });
  if (!category) return { error: t.categories.errors.notFound };
  if (category._count.children > 0 || category._count.transactions > 0) {
    return { error: t.categories.errors.hasReferences };
  }

  await db.category.delete({ where: { id: category.id } });
  revalidatePath('/', 'layout');
  return {};
}

export async function mergeCategoryAction(
  workspaceId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);

  const parsed = mergeCategorySchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };
  const { sourceId, targetId } = parsed.data;

  if (sourceId === targetId) {
    return { error: t.categories.errors.sameCategory };
  }

  const [source, target] = await Promise.all([
    db.category.findFirst({
      where: { id: sourceId, workspaceId },
      include: { _count: { select: { children: true } } },
    }),
    db.category.findFirst({ where: { id: targetId, workspaceId } }),
  ]);
  if (!source || !target) return { error: t.categories.errors.notFound };
  if (source.kind !== target.kind) {
    return { error: t.categories.errors.differentKind };
  }
  // Merging a parent into one of its own children (or any subcategory,
  // when the source has children) would break the 2-level tree.
  if (target.parentId === source.id) {
    return { error: t.categories.errors.targetIsChild };
  }
  if (source._count.children > 0 && target.parentId) {
    return { error: t.categories.errors.targetIsChild };
  }

  await db.$transaction([
    db.transaction.updateMany({
      where: { categoryId: source.id, workspaceId },
      data: { categoryId: target.id },
    }),
    db.recurrence.updateMany({
      where: { categoryId: source.id, workspaceId },
      data: { categoryId: target.id },
    }),
    db.category.updateMany({
      where: { parentId: source.id, workspaceId },
      data: { parentId: target.id },
    }),
    db.category.delete({ where: { id: source.id } }),
  ]);
  revalidatePath('/', 'layout');
  return {};
}
