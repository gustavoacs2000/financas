'use client';

import { Copy, Pencil, Plus } from 'lucide-react';
import { useState, useTransition } from 'react';

import {
  BudgetDialog,
  type BudgetCategoryOption,
  type BudgetFormValues,
} from '@/components/budgets/budget-dialog';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n/pt-BR';
import {
  copyPreviousMonthBudgetsAction,
  deleteBudgetAction,
} from '@/lib/actions/budgets';

export function NewBudgetButton({
  workspaceId,
  month,
  options,
}: {
  workspaceId: string;
  month: string;
  options: BudgetCategoryOption[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden data-icon="inline-start" />
        {t.budgets.new}
      </Button>
      <BudgetDialog
        workspaceId={workspaceId}
        month={month}
        options={options}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

export function CopyPreviousMonthButton({
  workspaceId,
  month,
}: {
  workspaceId: string;
  month: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function copy() {
    setError(null);
    startTransition(async () => {
      const result = await copyPreviousMonthBudgetsAction(workspaceId, month);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="outline" disabled={isPending} onClick={copy}>
        <Copy aria-hidden data-icon="inline-start" />
        {isPending ? t.budgets.copying : t.budgets.copyPrevious}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function BudgetRowActions({
  workspaceId,
  month,
  budget,
}: {
  workspaceId: string;
  month: string;
  budget: BudgetFormValues;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteBudgetAction(workspaceId, budget.id);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`${t.budgets.actions.edit}: ${budget.categoryName}`}
          onClick={() => setEditOpen(true)}
        >
          <Pencil aria-hidden />
        </Button>
        <ConfirmDeleteDialog
          title={t.budgets.actions.deleteTitle}
          description={t.budgets.actions.deleteDescription}
          label={`${t.budgets.actions.delete}: ${budget.categoryName}`}
          onConfirm={remove}
        />
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <BudgetDialog
        workspaceId={workspaceId}
        month={month}
        options={[]}
        budget={budget}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </div>
  );
}
