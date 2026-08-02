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
import { createGoalAction, updateGoalAction } from '@/lib/actions/goals';
import { goalSchema, type GoalInput } from '@/lib/schemas/goal';

export interface GoalFormValues extends GoalInput {
  id: string;
}

export function GoalDialog({
  workspaceId,
  goal,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  goal?: GoalFormValues;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const defaults: GoalInput = goal ?? { name: '', target: '', deadline: '' };
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GoalInput>({
    resolver: zodResolver(goalSchema),
    defaultValues: defaults,
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = goal
      ? await updateGoalAction(workspaceId, goal.id, values)
      : await createGoalAction(workspaceId, values);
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
          <DialogTitle>{goal ? t.goals.edit : t.goals.new}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`goal-name-${goal?.id ?? 'new'}`}>
              {t.goals.form.name}
            </Label>
            <Input
              id={`goal-name-${goal?.id ?? 'new'}`}
              placeholder={t.goals.form.namePlaceholder}
              aria-invalid={!!errors.name}
              {...register('name')}
            />
            {errors.name && (
              <p role="alert" className="text-sm text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`goal-target-${goal?.id ?? 'new'}`}>
              {t.goals.form.target}
            </Label>
            <Input
              id={`goal-target-${goal?.id ?? 'new'}`}
              inputMode="decimal"
              placeholder="0,00"
              aria-invalid={!!errors.target}
              {...register('target')}
            />
            {errors.target && (
              <p role="alert" className="text-sm text-destructive">
                {errors.target.message}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`goal-deadline-${goal?.id ?? 'new'}`}>
              {t.goals.form.deadline}
            </Label>
            <Input
              id={`goal-deadline-${goal?.id ?? 'new'}`}
              type="date"
              aria-invalid={!!errors.deadline}
              {...register('deadline')}
            />
            {errors.deadline && (
              <p role="alert" className="text-sm text-destructive">
                {errors.deadline.message}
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
                ? t.goals.form.submitting
                : goal
                  ? t.goals.form.submitSave
                  : t.goals.form.submitCreate}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
