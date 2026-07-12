'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

import { t } from '@/i18n/pt-BR';
import { requireUser, requireWorkspaceAccess } from '@/lib/authz';
import { db } from '@/lib/db';
import { createWorkspaceSchema } from '@/lib/schemas/workspace';
import { createWorkspaceWithDefaultCategories } from '@/lib/workspace-setup';
import { WORKSPACE_COOKIE } from '@/lib/workspaces';

async function selectWorkspaceCookie(workspaceId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(WORKSPACE_COOKIE, workspaceId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function createWorkspaceAction(
  input: unknown,
): Promise<{ error: string } | void> {
  const user = await requireUser();

  const parsed = createWorkspaceSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };

  const workspace = await db.$transaction((tx) =>
    createWorkspaceWithDefaultCategories(tx, {
      ownerId: user.id,
      ...parsed.data,
    }),
  );

  await selectWorkspaceCookie(workspace.id);
  revalidatePath('/', 'layout');
}

export async function switchWorkspaceAction(
  workspaceId: string,
): Promise<void> {
  await requireWorkspaceAccess(workspaceId);
  await selectWorkspaceCookie(workspaceId);
  revalidatePath('/', 'layout');
}
