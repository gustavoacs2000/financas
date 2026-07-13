'use client';

import { Pencil, Plus } from 'lucide-react';
import { useState, useTransition } from 'react';

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import {
  RecurrenceDialog,
  type RecurrenceFormValues,
} from '@/components/recurrences/recurrence-dialog';
import type {
  AccountPickerOption,
  CategoryPickerOption,
} from '@/components/transactions/transaction-dialog';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n/pt-BR';
import { deleteRecurrenceAction } from '@/lib/actions/recurrences';

export function NewRecurrenceButton({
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
        {t.recurrences.new}
      </Button>
      <RecurrenceDialog
        workspaceId={workspaceId}
        accounts={accounts}
        categories={categories}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

export function RecurrenceRowActions({
  workspaceId,
  recurrence,
  accounts,
  categories,
}: {
  workspaceId: string;
  recurrence: RecurrenceFormValues;
  accounts: AccountPickerOption[];
  categories: CategoryPickerOption[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`${t.recurrences.edit}: ${recurrence.description}`}
        onClick={() => setEditOpen(true)}
      >
        <Pencil aria-hidden />
      </Button>
      <ConfirmDeleteDialog
        title={t.recurrences.actions.deleteTitle}
        description={t.recurrences.actions.deleteDescription}
        label={`${t.recurrences.actions.delete}: ${recurrence.description}`}
        onConfirm={() => {
          setError(null);
          startTransition(async () => {
            const result = await deleteRecurrenceAction(
              workspaceId,
              recurrence.id,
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
      <RecurrenceDialog
        workspaceId={workspaceId}
        accounts={accounts}
        categories={categories}
        recurrence={recurrence}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </div>
  );
}
