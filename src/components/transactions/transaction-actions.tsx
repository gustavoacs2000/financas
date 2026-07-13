'use client';

import { Pencil, Plus } from 'lucide-react';
import { useState, useTransition } from 'react';

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import {
  TransactionDialog,
  type AccountPickerOption,
  type CategoryPickerOption,
  type TransactionFormValues,
} from '@/components/transactions/transaction-dialog';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n/pt-BR';
import { deleteTransactionAction } from '@/lib/actions/transactions';

export function NewTransactionButton({
  workspaceId,
  accounts,
  categories,
}: {
  workspaceId: string;
  accounts: AccountPickerOption[];
  categories: CategoryPickerOption[];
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
}: {
  workspaceId: string;
  transaction: TransactionFormValues;
  accounts: AccountPickerOption[];
  categories: CategoryPickerOption[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const isTransfer = transaction.type === 'TRANSFER';

  return (
    <div className="flex items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`${t.transactions.actions.edit}: ${transaction.description}`}
        onClick={() => setEditOpen(true)}
      >
        <Pencil aria-hidden />
      </Button>
      <ConfirmDeleteDialog
        title={t.transactions.actions.deleteTitle}
        description={
          isTransfer
            ? t.transactions.actions.deleteTransferDescription
            : t.transactions.actions.deleteDescription
        }
        label={`${t.transactions.actions.delete}: ${transaction.description}`}
        onConfirm={() => {
          setError(null);
          startTransition(async () => {
            const result = await deleteTransactionAction(
              workspaceId,
              transaction.id,
            );
            if (result.error) setError(result.error);
          });
        }}
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <TransactionDialog
        workspaceId={workspaceId}
        accounts={accounts}
        categories={categories}
        transaction={transaction}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </div>
  );
}
