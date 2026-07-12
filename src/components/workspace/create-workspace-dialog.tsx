'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { t } from '@/i18n/pt-BR';
import { createWorkspaceAction } from '@/lib/actions/workspaces';
import { cn } from '@/lib/utils';
import {
  createWorkspaceSchema,
  type CreateWorkspaceInput,
} from '@/lib/schemas/workspace';

const TYPE_OPTIONS = [
  {
    value: 'PERSONAL',
    label: t.workspace.create.personal,
    hint: t.workspace.create.personalHint,
  },
  {
    value: 'BUSINESS',
    label: t.workspace.create.business,
    hint: t.workspace.create.businessHint,
  },
] as const;

export function CreateWorkspaceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateWorkspaceInput>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: { name: '', type: 'BUSINESS' },
  });
  const selectedType = useWatch({ control, name: 'type' });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await createWorkspaceAction(values);
    if (result?.error) {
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.workspace.create.title}</DialogTitle>
          <DialogDescription>
            {t.workspace.create.description}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="workspace-name">{t.workspace.create.name}</Label>
            <Input
              id="workspace-name"
              placeholder={t.workspace.create.namePlaceholder}
              aria-invalid={!!errors.name}
              {...register('name')}
            />
            {errors.name && (
              <p role="alert" className="text-sm text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">
              {t.workspace.create.typeLabel}
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TYPE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    'flex cursor-pointer flex-col gap-1 rounded-lg border p-3 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
                    selectedType === option.value
                      ? 'border-ring bg-muted'
                      : 'hover:bg-muted/50',
                  )}
                >
                  <input
                    type="radio"
                    value={option.value}
                    className="sr-only"
                    {...register('type')}
                  />
                  <span className="text-sm font-medium">{option.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {option.hint}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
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
              {t.workspace.create.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? t.workspace.create.submitting
                : t.workspace.create.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
