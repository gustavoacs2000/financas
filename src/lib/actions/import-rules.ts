'use server';

import { revalidatePath } from 'next/cache';

import { t } from '@/i18n/pt-BR';
import { requireWorkspaceAccess } from '@/lib/authz';
import { db } from '@/lib/db';
import { importRuleSchema } from '@/lib/schemas/import';

export interface ActionResult {
  error?: string;
}

/** Rejects a second rule with the same text (compared case-insensitively). */
async function patternTaken(
  workspaceId: string,
  pattern: string,
  exceptId?: string,
): Promise<boolean> {
  const existing = await db.importRule.findFirst({
    where: {
      workspaceId,
      pattern: { equals: pattern, mode: 'insensitive' },
      ...(exceptId ? { NOT: { id: exceptId } } : {}),
    },
    select: { id: true },
  });
  return !!existing;
}

async function categoryInWorkspace(
  workspaceId: string,
  categoryId: string,
): Promise<boolean> {
  const category = await db.category.findFirst({
    where: { id: categoryId, workspaceId },
    select: { id: true },
  });
  return !!category;
}

export async function createImportRuleAction(
  workspaceId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);
  const parsed = importRuleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? t.rules.errors.failed };
  }
  if (!(await categoryInWorkspace(workspaceId, parsed.data.categoryId))) {
    return { error: t.imports.errors.categoryNotFound };
  }
  if (await patternTaken(workspaceId, parsed.data.pattern)) {
    return { error: t.rules.errors.duplicate };
  }

  await db.importRule.create({
    data: {
      workspaceId,
      pattern: parsed.data.pattern,
      categoryId: parsed.data.categoryId,
    },
  });
  revalidatePath('/configuracoes/regras');
  return {};
}

export async function updateImportRuleAction(
  workspaceId: string,
  ruleId: string,
  input: unknown,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);
  const parsed = importRuleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? t.rules.errors.failed };
  }
  if (!(await categoryInWorkspace(workspaceId, parsed.data.categoryId))) {
    return { error: t.imports.errors.categoryNotFound };
  }
  if (await patternTaken(workspaceId, parsed.data.pattern, ruleId)) {
    return { error: t.rules.errors.duplicate };
  }

  const { count } = await db.importRule.updateMany({
    where: { id: ruleId, workspaceId },
    data: {
      pattern: parsed.data.pattern,
      categoryId: parsed.data.categoryId,
    },
  });
  if (count === 0) return { error: t.rules.errors.notFound };

  revalidatePath('/configuracoes/regras');
  return {};
}

export async function deleteImportRuleAction(
  workspaceId: string,
  ruleId: string,
): Promise<ActionResult> {
  await requireWorkspaceAccess(workspaceId);
  const { count } = await db.importRule.deleteMany({
    where: { id: ruleId, workspaceId },
  });
  if (count === 0) return { error: t.rules.errors.notFound };

  revalidatePath('/configuracoes/regras');
  return {};
}
