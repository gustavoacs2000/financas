'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';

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
  createAccountAction,
  updateAccountAction,
} from '@/lib/actions/accounts';
import { accountSchema } from '@/lib/schemas/account';

const ACCOUNT_TYPES = [
  'CHECKING',
  'SAVINGS',
  'WALLET',
  'INVESTMENT',
  'CREDIT_CARD',
] as const;

/** Serializable account snapshot for prefilling the edit form. */
export interface AccountFormValues {
  id: string;
  name: string;
  type: (typeof ACCOUNT_TYPES)[number];
  initialBalance: string;
  closingDay: string;
  dueDay: string;
  limit: string;
}

/**
 * Flat form shape: all fields always registered; the discriminated-union
 * schema decides which are required (and the action re-validates).
 */
type AccountFormShape = Omit<AccountFormValues, 'id'>;

const accountResolver = zodResolver(
  accountSchema,
) as unknown as Resolver<AccountFormShape>;

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

export function AccountDialog({
  workspaceId,
  account,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  account?: AccountFormValues;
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
  } = useForm<AccountFormShape>({
    resolver: accountResolver,
    defaultValues: account ?? {
      name: '',
      type: 'CHECKING',
      initialBalance: '0,00',
      closingDay: '1',
      dueDay: '10',
      limit: '',
    },
  });
  const selectedType = useWatch({ control, name: 'type' });
  const creditCard = selectedType === 'CREDIT_CARD';

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = account
      ? await updateAccountAction(workspaceId, account.id, values)
      : await createAccountAction(workspaceId, values);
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {account ? t.accounts.edit : t.accounts.new}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="account-name">{t.accounts.form.name}</Label>
            <Input
              id="account-name"
              placeholder={t.accounts.form.namePlaceholder}
              aria-invalid={!!errors.name}
              {...register('name')}
            />
            <FieldError message={errors.name?.message} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="account-type">{t.accounts.form.type}</Label>
              <NativeSelect id="account-type" {...register('type')}>
                {ACCOUNT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t.accounts.types[type]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="account-initial">
                {t.accounts.form.initialBalance}
              </Label>
              <Input
                id="account-initial"
                inputMode="decimal"
                placeholder="0,00"
                aria-invalid={!!errors.initialBalance}
                {...register('initialBalance')}
              />
              <FieldError message={errors.initialBalance?.message} />
            </div>
          </div>
          {creditCard && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="account-closing">
                  {t.accounts.form.closingDay}
                </Label>
                <Input
                  id="account-closing"
                  inputMode="numeric"
                  aria-invalid={!!errors.closingDay}
                  {...register('closingDay')}
                />
                <FieldError message={errors.closingDay?.message} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="account-due">{t.accounts.form.dueDay}</Label>
                <Input
                  id="account-due"
                  inputMode="numeric"
                  aria-invalid={!!errors.dueDay}
                  {...register('dueDay')}
                />
                <FieldError message={errors.dueDay?.message} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="account-limit">{t.accounts.form.limit}</Label>
                <Input
                  id="account-limit"
                  inputMode="decimal"
                  placeholder="0,00"
                  aria-invalid={!!errors.limit}
                  {...register('limit')}
                />
                <FieldError message={errors.limit?.message} />
              </div>
            </div>
          )}
          <FieldError message={serverError ?? undefined} />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t.accounts.form.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? t.accounts.form.submitting
                : account
                  ? t.accounts.form.submitSave
                  : t.accounts.form.submitCreate}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
