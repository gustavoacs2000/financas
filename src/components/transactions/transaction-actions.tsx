'use client';

import { Check, Pencil, Plus } from 'lucide-react';
import { useState, useTransition } from 'react';

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import {
  TransactionDialog,
  type AccountPickerOption,
  type CategoryPickerOption,
  type TransactionFormValues,
  type WorkspacePickerOption,
} from '@/components/transactions/transaction-dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import { t } from '@/i18n/pt-BR';
import {
  confirmTransactionAction,
  deleteTransactionAction,
} from '@/lib/actions/transactions';
import type { UpdateScope } from '@/lib/schemas/transaction';

export function NewTransactionButton({
  workspaceId,
  accounts,
  categories,
  workspaces,
}: {
  workspaceId: string;
  accounts: AccountPickerOption[];
  categories: CategoryPickerOption[];
  workspaces?: WorkspacePickerOption[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={accounts.length === 0}>
        <Plus aria-hidden data-icon="inline-start" />
        {t.transactions.new}
      </Button>
      <TransactionDialog
        workspaceId={workspaceId}
        accounts={accounts}
        categories={categories}
        workspaces={workspaces}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

export function TransactionRowActions({
  workspaceId,
  transaction,
  accounts,
  categories,
  workspaces,
}: {
  workspaceId: string;
  transaction: TransactionFormValues;
  accounts: AccountPickerOption[];
  categories: CategoryPickerOption[];
  workspaces?: WorkspacePickerOption[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const isTransfer = transaction.type === 'TRANSFER';
  const isInstallment = !!transaction.installmentTotal;

  function runDelete(scope: UpdateScope) {
    setError(null);
    startTransition(async () => {
      const result = await deleteTransactionAction(
        workspaceId,
        transaction.id,
        scope,
      );
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex items-center gap-0.5">
      {!transaction.cleared && (
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={isPending}
          aria-label={`${t.transactions.actions.confirm}: ${transaction.description}`}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              const result = await confirmTransactionAction(
                workspaceId,
                transaction.id,
              );
              if (result.error) setError(result.error);
            });
          }}
        >
          <Check
            aria-hidden
            className="text-emerald-600 dark:text-emerald-400"
          />
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`${t.transactions.actions.edit}: ${transaction.description}`}
        onClick={() => setEditOpen(true)}
      >
        <Pencil aria-hidden />
      </Button>
      {isInstallment ? (
        <InstallmentDeleteDialog
          description={transaction.description}
          onConfirm={runDelete}
        />
      ) : (
        <ConfirmDeleteDialog
          title={t.transactions.actions.deleteTitle}
          description={
            isTransfer
              ? t.transactions.actions.deleteTransferDescription
              : t.transactions.actions.deleteDescription
          }
          label={`${t.transactions.actions.delete}: ${transaction.description}`}
          onConfirm={() => runDelete('one')}
        />
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <TransactionDialog
        workspaceId={workspaceId}
        accounts={accounts}
        categories={categories}
        workspaces={workspaces}
        transaction={transaction}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </div>
  );
}

/** Delete dialog for installments: "só esta" or "esta e as futuras". */
function InstallmentDeleteDialog({
  description,
  onConfirm,
}: {
  description: string;
  onConfirm: (scope: UpdateScope) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`${t.transactions.actions.delete}: ${description}`}
          />
        }
      >
        <Trash2 aria-hidden className="text-destructive" />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t.transactions.scope.deleteTitle}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t.transactions.scope.deleteDescription}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.transactions.actions.cancel}</AlertDialogCancel>
          <AlertDialogAction
            variant="outline"
            onClick={() => {
              setOpen(false);
              onConfirm('one');
            }}
          >
            {t.transactions.scope.one}
          </AlertDialogAction>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              setOpen(false);
              onConfirm('future');
            }}
          >
            {t.transactions.scope.future}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
