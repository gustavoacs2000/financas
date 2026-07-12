import { cookies } from 'next/headers';

import { requireUser } from '@/lib/authz';
import { db } from '@/lib/db';

/** Cookie that remembers the workspace the user is currently viewing. */
export const WORKSPACE_COOKIE = 'grana.workspace';

/** All workspaces the authenticated user owns or belongs to. */
export async function listUserWorkspaces() {
  const user = await requireUser();
  return db.workspace.findMany({
    where: {
      OR: [{ ownerId: user.id }, { members: { some: { userId: user.id } } }],
    },
    orderBy: { createdAt: 'asc' },
  });
}

/**
 * The workspace currently selected via cookie, falling back to the user's
 * first workspace when the cookie is missing or points somewhere invalid.
 * Accepts a pre-fetched list to avoid querying twice in the same request.
 */
export async function getCurrentWorkspace(
  prefetched?: Awaited<ReturnType<typeof listUserWorkspaces>>,
) {
  const workspaces = prefetched ?? (await listUserWorkspaces());
  if (workspaces.length === 0) return null;

  const cookieStore = await cookies();
  const selectedId = cookieStore.get(WORKSPACE_COOKIE)?.value;
  return workspaces.find((w) => w.id === selectedId) ?? workspaces[0];
}
