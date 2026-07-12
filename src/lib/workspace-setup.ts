import type { Prisma } from '@/generated/prisma/client';
import type { WorkspaceType } from '@/generated/prisma/enums';
import { defaultCategoriesFor } from '@/lib/domain/default-categories';

/**
 * Creates a workspace with its default category tree (PF or PJ).
 * Run inside a transaction so a half-seeded workspace never exists.
 * Kept free of Next.js imports so the seed script can reuse it.
 */
export async function createWorkspaceWithDefaultCategories(
  tx: Prisma.TransactionClient,
  params: { ownerId: string; name: string; type: WorkspaceType },
) {
  const workspace = await tx.workspace.create({ data: params });

  for (const category of defaultCategoriesFor(params.type)) {
    const parent = await tx.category.create({
      data: {
        workspaceId: workspace.id,
        name: category.name,
        icon: category.icon,
        color: category.color,
        kind: category.kind,
      },
    });
    if (category.children?.length) {
      await tx.category.createMany({
        data: category.children.map((child) => ({
          workspaceId: workspace.id,
          parentId: parent.id,
          name: child.name,
          kind: category.kind,
        })),
      });
    }
  }

  return workspace;
}
