import { redirect } from 'next/navigation';
import { cache } from 'react';

import { t } from '@/i18n/pt-BR';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

/** Resolves the authenticated user or redirects to the login page. */
export const requireUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');
  return session.user;
});

/**
 * Multi-tenancy gate: every server action that touches workspace data MUST
 * call this first. Resolves the workspace only if the authenticated user
 * owns it (or is a member — shared workspaces land in v2).
 */
export async function requireWorkspaceAccess(workspaceId: string) {
  const user = await requireUser();
  const workspace = await db.workspace.findFirst({
    where: {
      id: workspaceId,
      OR: [{ ownerId: user.id }, { members: { some: { userId: user.id } } }],
    },
  });
  if (!workspace) throw new Error(t.workspace.accessDenied);
  return workspace;
}
