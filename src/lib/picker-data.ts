import { db } from '@/lib/db';

/** Active accounts and categories for form pickers, workspace-scoped. */
export async function loadPickerData(workspaceId: string) {
  const [accounts, categories] = await Promise.all([
    db.account.findMany({
      where: { workspaceId, archived: false },
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true },
    }),
    db.category.findMany({
      where: { workspaceId, archived: false },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, kind: true, parentId: true },
    }),
  ]);
  return { accounts, categories };
}
