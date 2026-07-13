'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import type {
  AccountPickerOption,
  CategoryPickerOption,
} from '@/components/transactions/transaction-dialog';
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
import {
  createRecurrenceAction,
  updateRecurrenceAction,
} from '@/lib/actions/recurrences';
import {
  recurrenceSchema,
  type RecurrenceInput,
} from '@/lib/schemas/recurrence';
import { cn } from '@/lib/utils';

export interface RecurrenceFormValues extends RecurrenceInput {
  id: string;
}

function today(): string {
  return new Date().toLocaleDateString('en-CA');
}

export function RecurrenceDialog({
  workspaceId,
  accounts,
  categories,
  recurrence,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  accounts: AccountPickerOption[];
  categories: CategoryPickerOption[];
  recurrence?: RecurrenceFormValues;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RecurrenceInput>({
    resolver: zodResolver(recurrenceSchema),
    defaultValues: recurrence ?? {
      type: 'EXPENSE',
      description: '',
      amount: '',
      accountId: accounts[0]?.id ?? '',
      categoryId: '',
      frequency: 'MONTHLY',
      interval: '1',
      startDate: today(),
      endDate: '',
      notes: '',
    },
  });
  const type = useWatch({ control, name: 'type' });

  const categoryOptions = categories
    .filter((category) => category.kind === type && !category.parentId)
    .flatMap((parent) => [
      parent,
      ...categories.filter((category) => category.parentId === parent.id),
    ]);

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = recurrence
      ? await updateRecurrenceAction(workspaceId, recurrence.id, values)
      : await createRecurrenceAction(workspaceId, values);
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
          <DialogTitle>
            {recurrence ? t.recurrences.edit : t.recurrences.new}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <fieldset className="grid grid-cols-2 gap-1 rounded-lg border p-1">
            <legend className="sr-only">{t.transactions.filters.type}</legend>
            {(['EXPENSE', 'INCOME'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={type === option}
                onClick={() => {
                  setValue('type', option);
                  setValue('categoryId', '');
                }}
                className={cn(
                  'rounded-md px-2 py-1 text-sm font-medium transition-colors',
                  type === option
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                {t.transactions.types[option]}
              </button>
            ))}
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor="rec-description">
              {t.transactions.form.description}
            </Label>
            <Input
              id="rec-description"
              aria-invalid={!!errors.description}
              {...register('description')}
            />
            {errors.description && (
              <p role="alert" className="text-sm text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-amount">{t.transactions.form.amount}</Label>
              <Input
                id="rec-amount"
                inputMode="decimal"
                placeholder={t.transactions.form.amountPlaceholder}
                aria-invalid={!!errors.amount}
                {...register('amount')}
              />
              {errors.amount && (
                <p role="alert" className="text-sm text-destructive">
                  {errors.amount.message}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-account">{t.transactions.form.account}</Label>
              <NativeSelect id="rec-account" {...register('accountId')}>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-category">
                {t.transactions.form.category}
              </Label>
              <NativeSelect id="rec-category" {...register('categoryId')}>
                <option value="">{t.transactions.form.noCategory}</option>
                {categoryOptions.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.parentId ? `— ${category.name}` : category.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-frequency">
                {t.recurrences.frequency.label}
              </Label>
              <NativeSelect id="rec-frequency" {...register('frequency')}>
                {(['WEEKLY', 'MONTHLY', 'YEARLY'] as const).map((option) => (
                  <option key={option} value={option}>
                    {t.recurrences.frequency[option]}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-interval">
                {t.recurrences.form.interval}
              </Label>
              <Input
                id="rec-interval"
                inputMode="numeric"
                aria-invalid={!!errors.interval}
                {...register('interval')}
              />
              {errors.interval && (
                <p role="alert" className="text-sm text-destructive">
                  {errors.interval.message}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-start">{t.recurrences.form.startDate}</Label>
              <Input
                id="rec-start"
                type="date"
                aria-invalid={!!errors.startDate}
                {...register('startDate')}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-end">{t.recurrences.form.endDate}</Label>
              <Input id="rec-end" type="date" {...register('endDate')} />
            </div>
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
              {t.recurrences.form.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? t.recurrences.form.submitting
                : recurrence
                  ? t.recurrences.form.submitSave
                  : t.recurrences.form.submitCreate}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
