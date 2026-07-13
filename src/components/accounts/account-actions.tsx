'use client';

import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import { useState, useTransition } from 'react';

import {
  AccountDialog,
  type AccountFormValues,
} from '@/components/accounts/account-dialog';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n/pt-BR';
import {
  deleteAccountAction,
  setAccountArchivedAction,
} from '@/lib/actions/accounts';

export function NewAccountButton({ workspaceId }: { workspaceId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden data-icon="inline-start" />
        {t.accounts.new}
      </Button>
      <AccountDialog
        workspaceId={workspaceId}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

export function AccountRowActions({
  workspaceId,
  account,
  archived,
}: {
  workspaceId: string;
  account: AccountFormValues;
  archived: boolean;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<{ error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t.accounts.edit}
          onClick={() => setEditOpen(true)}
        >
          <Pencil aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={isPending}
          aria-label={
            archived ? t.accounts.actions.unarchive : t.accounts.actions.archive
          }
          onClick={() =>
            run(() =>
              setAccountArchivedAction(workspaceId, account.id, !archived),
            )
          }
        >
          {archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
        </Button>
        <ConfirmDeleteDialog
          title={t.accounts.actions.deleteTitle}
          description={t.accounts.actions.deleteDescription}
          label={t.accounts.actions.delete}
          onConfirm={() =>
            run(() => deleteAccountAction(workspaceId, account.id))
          }
        />
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <AccountDialog
        workspaceId={workspaceId}
        account={account}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </div>
  );
}
