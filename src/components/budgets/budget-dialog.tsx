'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { t } from '@/i18n/pt-BR';
import { setBudgetAction } from '@/lib/actions/budgets';
import { budgetSchema, type BudgetInput } from '@/lib/schemas/budget';

export interface BudgetCategoryOption {
  id: string;
  /** Display name; subcategories come as "Pai › Filha". */
  name: string;
}

export interface BudgetFormValues extends BudgetInput {
  id: string;
  categoryName: string;
}

export function BudgetDialog({
  workspaceId,
  month,
  options,
  budget,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  month: string;
  /** Expense categories without a budget in this month (create mode only). */
  options: BudgetCategoryOption[];
  budget?: BudgetFormValues;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BudgetInput>({
    resolver: zodResolver(budgetSchema),
    defaultValues: budget ?? { categoryId: '', amount: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await setBudgetAction(workspaceId, month, values);
    if (result.error) {
      setServerError(result.error);
      return;
    }
    reset();
    onOpenChange(false);
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        setServerError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{budget ? t.budgets.edit : t.budgets.new}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            {budget ? (
              <>
                <p className="text-sm font-medium">{t.budgets.form.category}</p>
                <p className="text-sm text-muted-foreground">
                  {budget.categoryName}
                </p>
              </>
            ) : (
              <>
                <Label htmlFor="budget-category">
                  {t.budgets.form.category}
                </Label>
                <NativeSelect
                  id="budget-category"
                  aria-invalid={!!errors.categoryId}
                  {...register('categoryId')}
                >
                  <option value="" disabled>
                    —
                  </option>
                  {options.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </NativeSelect>
              </>
            )}
            {errors.categoryId && (
              <p role="alert" className="text-sm text-destructive">
                {errors.categoryId.message}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {t.budgets.includesSubcategories}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="budget-limit">{t.budgets.form.limit}</Label>
            <Input
              id="budget-limit"
              inputMode="decimal"
              placeholder={t.budgets.form.limitPlaceholder}
              aria-invalid={!!errors.amount}
              {...register('amount')}
            />
            {errors.amount && (
              <p role="alert" className="text-sm text-destructive">
                {errors.amount.message}
              </p>
            )}
          </div>
          {serverError && (
            <p role="alert" className="text-sm text-destructive">
              {serverError}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t.budgets.form.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? t.budgets.form.submitting
                : budget
                  ? t.budgets.form.submitSave
                  : t.budgets.form.submitCreate}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
