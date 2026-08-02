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
import {
  createImportRuleAction,
  updateImportRuleAction,
} from '@/lib/actions/import-rules';
import { importRuleSchema, type ImportRuleInput } from '@/lib/schemas/import';

export interface RuleCategoryOption {
  id: string;
  name: string;
}

export interface RuleFormValues extends ImportRuleInput {
  id: string;
}

export function RuleDialog({
  workspaceId,
  categories,
  rule,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  categories: RuleCategoryOption[];
  rule?: RuleFormValues;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ImportRuleInput>({
    resolver: zodResolver(importRuleSchema),
    defaultValues: rule ?? { pattern: '', categoryId: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = rule
      ? await updateImportRuleAction(workspaceId, rule.id, values)
      : await createImportRuleAction(workspaceId, values);
    if (result.error) {
      setServerError(result.error);
      return;
    }
    if (!rule) reset();
    onOpenChange(false);
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset(rule ?? { pattern: '', categoryId: '' });
        setServerError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{rule ? t.rules.edit : t.rules.new}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="rule-pattern">{t.rules.pattern}</Label>
            <Input
              id="rule-pattern"
              placeholder={t.rules.patternPlaceholder}
              aria-invalid={!!errors.pattern}
              {...register('pattern')}
            />
            {errors.pattern && (
              <p role="alert" className="text-sm text-destructive">
                {errors.pattern.message}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="rule-category">{t.rules.category}</Label>
            <NativeSelect
              id="rule-category"
              aria-invalid={!!errors.categoryId}
              {...register('categoryId')}
            >
              <option value="" disabled>
                —
              </option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </NativeSelect>
            {errors.categoryId && (
              <p role="alert" className="text-sm text-destructive">
                {errors.categoryId.message}
              </p>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{t.rules.hint}</p>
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
              {t.imports.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t.imports.submitting : t.rules.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
