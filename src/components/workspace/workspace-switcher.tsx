'use client';

import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useState, useTransition } from 'react';

import { CreateWorkspaceDialog } from '@/components/workspace/create-workspace-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { t } from '@/i18n/pt-BR';
import { switchWorkspaceAction } from '@/lib/actions/workspaces';

export interface WorkspaceOption {
  id: string;
  name: string;
  type: 'PERSONAL' | 'BUSINESS';
}

export function WorkspaceSwitcher({
  workspaces,
  currentWorkspaceId,
}: {
  workspaces: WorkspaceOption[];
  currentWorkspaceId?: string;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const current = workspaces.find((w) => w.id === currentWorkspaceId);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              disabled={isPending}
              aria-label={t.workspace.switcherLabel}
              className="max-w-56 justify-between gap-2"
            />
          }
        >
          <span className="truncate">{current?.name ?? t.app.name}</span>
          {current && <TypeBadge type={current.type} />}
          <ChevronsUpDown
            aria-hidden
            className="size-3.5 text-muted-foreground"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56">
          {workspaces.map((workspace) => (
            <DropdownMenuItem
              key={workspace.id}
              onClick={() =>
                startTransition(() => switchWorkspaceAction(workspace.id))
              }
            >
              <span className="truncate">{workspace.name}</span>
              <TypeBadge type={workspace.type} />
              {workspace.id === currentWorkspaceId && (
                <Check aria-hidden className="ml-auto size-4" />
              )}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden className="size-4" />
            {t.workspace.create.trigger}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}

function TypeBadge({ type }: { type: 'PERSONAL' | 'BUSINESS' }) {
  return (
    <span className="rounded border px-1 py-px text-[10px] font-medium text-muted-foreground">
      {t.workspace.types[type]}
    </span>
  );
}
