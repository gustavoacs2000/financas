'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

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
import { Textarea } from '@/components/ui/textarea';
import { t } from '@/i18n/pt-BR';
import {
  createTransactionAction,
  listWorkspaceAccountsAction,
  updateTransactionAction,
} from '@/lib/actions/transactions';
import {
  transactionSchema,
  type TransactionInput,
  type UpdateScope,
} from '@/lib/schemas/transaction';
import { cn } from '@/lib/utils';

export interface AccountPickerOption {
  id: string;
  name: string;
}

export interface WorkspacePickerOption {
  id: string;
  name: string;
}

export interface CategoryPickerOption {
  id: string;
  name: string;
  kind: 'INCOME' | 'EXPENSE';
  parentId: string | null;
}

export interface TransactionFormValues {
  id: string;
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  description: string;
  amount: string;
  date: string;
  cleared: boolean;
  notes: string;
  tags: string;
  accountId: string;
  categoryId: string;
  fromAccountId: string;
  toAccountId: string;
  installmentIndex?: number | null;
  installmentTotal?: number | null;
  /** Transfer whose legs live in different workspaces. */
  crossWorkspace?: boolean;
}

/** Today as "YYYY-MM-DD" in the user's local timezone. */
function today(): string {
  return new Date().toLocaleDateString('en-CA');
}

const TYPE_OPTIONS = ['EXPENSE', 'INCOME', 'TRANSFER'] as const;

export function TransactionDialog({
  workspaceId,
  accounts,
  categories,
  workspaces = [],
  transaction,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  accounts: AccountPickerOption[];
  categories: CategoryPickerOption[];
  /** All workspaces the user can transfer into (incl. the current one). */
  workspaces?: WorkspacePickerOption[];
  transaction?: TransactionFormValues;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [scope, setScope] = useState<UpdateScope>('one');
  const editing = !!transaction;
  const isInstallment = !!transaction?.installmentTotal;
  const crossWorkspace = !!transaction?.crossWorkspace;

  const defaultValues: TransactionInput & {
    accountId: string;
    categoryId: string;
    fromAccountId: string;
    toAccountId: string;
    toWorkspaceId: string;
    installments: string;
  } = transaction
    ? { toWorkspaceId: '', installments: '', ...transaction }
    : {
        type: 'EXPENSE',
        description: '',
        amount: '',
        date: today(),
        cleared: true,
        notes: '',
        tags: '',
        accountId: accounts[0]?.id ?? '',
        categoryId: '',
        fromAccountId: accounts[0]?.id ?? '',
        toAccountId: accounts[1]?.id ?? '',
        toWorkspaceId: '',
        installments: '',
      };

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TransactionInput>({
    resolver: zodResolver(transactionSchema),
    defaultValues,
  });
  const type = useWatch({ control, name: 'type' });
  const isTransfer = type === 'TRANSFER';
  // Union error shapes: pull the variant-specific fields loosely.
  const fieldErrors = errors as Partial<
    Record<
      | 'accountId'
      | 'categoryId'
      | 'fromAccountId'
      | 'toAccountId'
      | 'installments',
      { message?: string }
    >
  >;

  // Destination workspace for transfers: '' = current workspace.
  const toWorkspaceId =
    (useWatch({ control, name: 'toWorkspaceId' as never }) as string) ?? '';
  const [destAccounts, setDestAccounts] =
    useState<AccountPickerOption[]>(accounts);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!toWorkspaceId || toWorkspaceId === workspaceId) {
        setDestAccounts(accounts);
        return;
      }
      const fetched = await listWorkspaceAccountsAction(toWorkspaceId);
      if (!cancelled) {
        setDestAccounts(fetched);
        setValue('toAccountId', fetched[0]?.id ?? '');
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [toWorkspaceId, workspaceId, accounts, setValue]);

  /** Category options for the current kind: parents, then their children. */
  const categoryOptions = categories
    .filter((category) => category.kind === type && !category.parentId)
    .flatMap((parent) => [
      parent,
      ...categories.filter((category) => category.parentId === parent.id),
    ]);

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = transaction
      ? await updateTransactionAction(
          workspaceId,
          transaction.id,
          values,
          scope,
        )
      : await createTransactionAction(workspaceId, values);
    if (result.error) {
      setServerError(result.error);
      return;
    }
    reset();
    setScope('one');
    onOpenChange(false);
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        setServerError(null);
        setScope('one');
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editing ? t.transactions.edit : t.transactions.new}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <fieldset className="grid grid-cols-3 gap-1 rounded-lg border p-1">
            <legend className="sr-only">{t.transactions.filters.type}</legend>
            {TYPE_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={type === option}
                disabled={
                  editing &&
                  (transaction.type === 'TRANSFER') !== (option === 'TRANSFER')
                }
                onClick={() => {
                  setValue('type', option);
                  if (option !== 'TRANSFER') setValue('categoryId', '');
                }}
                className={cn(
                  'rounded-md px-2 py-1 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-40',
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
            <Label htmlFor="tx-description">
              {t.transactions.form.description}
            </Label>
            <Input
              id="tx-description"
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
              <Label htmlFor="tx-amount">{t.transactions.form.amount}</Label>
              <Input
                id="tx-amount"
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
              <Label htmlFor="tx-date">{t.transactions.form.date}</Label>
              <Input
                id="tx-date"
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
          </div>

          {isTransfer ? (
            crossWorkspace ? (
              <p className="text-xs text-muted-foreground">
                {t.transactions.form2.crossWorkspaceHint}
              </p>
            ) : (
              <>
                {!editing && workspaces.length > 1 && (
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="tx-to-workspace">
                      {t.transactions.form2.toWorkspace}
                    </Label>
                    <NativeSelect
                      id="tx-to-workspace"
                      {...register('toWorkspaceId' as never)}
                    >
                      {workspaces.map((workspace) => (
                        <option
                          key={workspace.id}
                          value={
                            workspace.id === workspaceId ? '' : workspace.id
                          }
                        >
                          {workspace.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="tx-from">
                      {t.transactions.form.fromAccount}
                    </Label>
                    <NativeSelect id="tx-from" {...register('fromAccountId')}>
                      {accounts.map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="tx-to">
                      {t.transactions.form.toAccount}
                    </Label>
                    <NativeSelect
                      id="tx-to"
                      aria-invalid={!!fieldErrors.toAccountId}
                      {...register('toAccountId')}
                    >
                      {destAccounts.map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.name}
                        </option>
                      ))}
                    </NativeSelect>
                    {fieldErrors.toAccountId && (
                      <p role="alert" className="text-sm text-destructive">
                        {fieldErrors.toAccountId.message}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="tx-account">
                    {t.transactions.form.account}
                  </Label>
                  <NativeSelect
                    id="tx-account"
                    aria-invalid={!!fieldErrors.accountId}
                    {...register('accountId')}
                  >
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="tx-category">
                    {t.transactions.form.category}
                  </Label>
                  <NativeSelect id="tx-category" {...register('categoryId')}>
                    <option value="">{t.transactions.form.noCategory}</option>
                    {categoryOptions.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.parentId
                          ? `— ${category.name}`
                          : category.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
              {type === 'EXPENSE' && !editing && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="tx-installments">
                    {t.transactions.installments.label}
                  </Label>
                  <NativeSelect
                    id="tx-installments"
                    aria-invalid={!!fieldErrors.installments}
                    {...register('installments' as never)}
                  >
                    <option value="">{t.transactions.installments.none}</option>
                    {Array.from({ length: 23 }, (_, i) => i + 2).map((n) => (
                      <option key={n} value={String(n)}>
                        {t.transactions.installments.times(n)}
                      </option>
                    ))}
                  </NativeSelect>
                  <p className="text-xs text-muted-foreground">
                    {t.transactions.installments.hint}
                  </p>
                </div>
              )}
            </>
          )}

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              {...register('cleared')}
            />
            {t.transactions.form.cleared}
          </label>

          <div className="flex flex-col gap-2">
            <Label htmlFor="tx-notes">{t.transactions.form.notes}</Label>
            <Textarea id="tx-notes" rows={2} {...register('notes')} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="tx-tags">{t.transactions.form.tags}</Label>
            <Input id="tx-tags" {...register('tags')} />
          </div>

          {editing && isInstallment && (
            <fieldset className="flex flex-col gap-1 rounded-lg border p-3">
              <legend className="px-1 text-xs font-medium">
                {t.transactions.scope.label}
              </legend>
              {(['one', 'future'] as const).map((option) => (
                <label key={option} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="tx-scope"
                    className="size-4 accent-primary"
                    checked={scope === option}
                    onChange={() => setScope(option)}
                  />
                  {t.transactions.scope[option]}
                </label>
              ))}
            </fieldset>
          )}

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
              {t.transactions.form.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? t.transactions.form.submitting
                : t.transactions.form.submitSave}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
