'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import {
  CATEGORY_COLORS,
  CATEGORY_ICON_NAMES,
  CategoryIcon,
} from '@/components/category-icon';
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
  createCategoryAction,
  updateCategoryAction,
} from '@/lib/actions/categories';
import { categorySchema, type CategoryInput } from '@/lib/schemas/category';
import { cn } from '@/lib/utils';

export interface CategoryOption {
  id: string;
  name: string;
  kind: 'INCOME' | 'EXPENSE';
  parentId: string | null;
}

export interface CategoryFormValues extends CategoryInput {
  id: string;
  hasChildren: boolean;
}

export function CategoryDialog({
  workspaceId,
  parents,
  category,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  /** Top-level categories that can act as parent. */
  parents: CategoryOption[];
  category?: CategoryFormValues;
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
  } = useForm<CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: category ?? {
      name: '',
      kind: 'EXPENSE',
      parentId: '',
      icon: 'tag',
      color: CATEGORY_COLORS[0],
    },
  });
  const kind = useWatch({ control, name: 'kind' });
  const icon = useWatch({ control, name: 'icon' });
  const color = useWatch({ control, name: 'color' });

  const parentOptions = parents.filter(
    (parent) => parent.kind === kind && parent.id !== category?.id,
  );

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = category
      ? await updateCategoryAction(workspaceId, category.id, values)
      : await createCategoryAction(workspaceId, values);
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
            {category ? t.categories.edit : t.categories.new}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="category-name">{t.categories.form.name}</Label>
            <Input
              id="category-name"
              aria-invalid={!!errors.name}
              {...register('name')}
            />
            {errors.name && (
              <p role="alert" className="text-sm text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="category-kind">{t.categories.form.kind}</Label>
              <NativeSelect
                id="category-kind"
                // Changing kind invalidates the selected parent.
                {...register('kind', {
                  onChange: () => setValue('parentId', ''),
                })}
              >
                <option value="EXPENSE">{t.categories.kinds.EXPENSE}</option>
                <option value="INCOME">{t.categories.kinds.INCOME}</option>
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="category-parent">
                {t.categories.form.parent}
              </Label>
              <NativeSelect
                id="category-parent"
                disabled={category?.hasChildren}
                {...register('parentId')}
              >
                <option value="">{t.categories.form.noParent}</option>
                {parentOptions.map((parent) => (
                  <option key={parent.id} value={parent.id}>
                    {parent.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">
              {t.categories.form.icon}
            </legend>
            <div className="grid max-h-32 grid-cols-9 gap-1 overflow-y-auto rounded-lg border p-2">
              {CATEGORY_ICON_NAMES.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-label={name}
                  aria-pressed={icon === name}
                  onClick={() => setValue('icon', name)}
                  className={cn(
                    'flex size-8 items-center justify-center rounded-md transition-colors hover:bg-muted',
                    icon === name && 'bg-muted ring-2 ring-ring',
                  )}
                >
                  <CategoryIcon name={name} color={color || undefined} />
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">
              {t.categories.form.color}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_COLORS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-label={option}
                  aria-pressed={color === option}
                  onClick={() => setValue('color', option)}
                  className={cn(
                    'size-6 rounded-full border border-black/10 transition-transform hover:scale-110',
                    color === option &&
                      'ring-2 ring-ring ring-offset-2 ring-offset-background',
                  )}
                  style={{ backgroundColor: option }}
                />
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
              {t.categories.form.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? t.categories.form.submitting
                : category
                  ? t.categories.form.submitSave
                  : t.categories.form.submitCreate}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
