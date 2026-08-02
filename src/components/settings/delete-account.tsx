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
import { deleteUserAccountAction } from '@/lib/actions/settings';
import {
  deleteAccountSchema,
  type DeleteAccountInput,
} from '@/lib/schemas/settings';

export function DeleteAccountSection() {
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DeleteAccountInput>({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: { password: '', confirmation: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    // On success the action redirects, so control never returns here.
    const result = await deleteUserAccountAction(values);
    if (result?.error) setServerError(result.error);
  });

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {t.deleteAccount.description}
      </p>
      <div>
        <Button variant="destructive" onClick={() => setOpen(true)}>
          {t.deleteAccount.title}
        </Button>
      </div>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) reset();
          setServerError(null);
          setOpen(next);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.deleteAccount.title}</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
            <p className="text-sm text-muted-foreground">
              {t.deleteAccount.description}
            </p>
            <div className="flex flex-col gap-2">
              <Label htmlFor="delete-password">
                {t.deleteAccount.password}
              </Label>
              <Input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                {...register('password')}
              />
              {errors.password && (
                <p role="alert" className="text-sm text-destructive">
                  {errors.password.message}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="delete-confirmation">
                {`${t.deleteAccount.confirmLabel} “${t.deleteAccount.confirmWord}”`}
              </Label>
              <Input
                id="delete-confirmation"
                autoComplete="off"
                aria-invalid={!!errors.confirmation}
                {...register('confirmation')}
              />
              {errors.confirmation && (
                <p role="alert" className="text-sm text-destructive">
                  {errors.confirmation.message}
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
                onClick={() => setOpen(false)}
              >
                {t.deleteAccount.cancel}
              </Button>
              <Button type="submit" variant="destructive" disabled={isSubmitting}>
                {isSubmitting
                  ? t.deleteAccount.submitting
                  : t.deleteAccount.submit}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
