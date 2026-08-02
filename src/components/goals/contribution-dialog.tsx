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
import { t } from '@/i18n/pt-BR';
import { addGoalContributionAction } from '@/lib/actions/goals';
import { contributionSchema, type ContributionInput } from '@/lib/schemas/goal';

export function ContributionDialog({
  workspaceId,
  goalId,
  defaultDate,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  goalId: string;
  defaultDate: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const defaults: ContributionInput = {
    amount: '',
    date: defaultDate,
    transactionId: '',
  };
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContributionInput>({
    resolver: zodResolver(contributionSchema),
    defaultValues: defaults,
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await addGoalContributionAction(workspaceId, goalId, values);
    if (result.error) {
      setServerError(result.error);
      return;
    }
    reset(defaults);
    onOpenChange(false);
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset(defaults);
        setServerError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.goals.contribution.add}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`contribution-amount-${goalId}`}>
              {t.goals.contribution.amount}
            </Label>
            <Input
              id={`contribution-amount-${goalId}`}
              inputMode="decimal"
              placeholder="0,00"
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
            <Label htmlFor={`contribution-date-${goalId}`}>
              {t.goals.contribution.date}
            </Label>
            <Input
              id={`contribution-date-${goalId}`}
              type="date"
              aria-invalid={!!errors.date}
              {...register('date')}
            />
            {errors.date && (
              <p role="alert" className="text-sm text-destructive">
                {errors.date.message}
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
              {t.goals.form.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? t.goals.contribution.submitting
                : t.goals.contribution.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
