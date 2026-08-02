'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { t } from '@/i18n/pt-BR';
import {
  changePasswordAction,
  updateProfileAction,
} from '@/lib/actions/settings';
import {
  passwordChangeSchema,
  profileSchema,
  type PasswordChangeInput,
  type ProfileInput,
} from '@/lib/schemas/settings';

export function ProfileSettingsForm({ name }: { name: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name },
  });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    setServerError(null);
    const result = await updateProfileAction(values);
    if (result.error) setServerError(result.error);
    else setMessage(t.settings.saved);
  });

  return (
    <form
      onSubmit={onSubmit}
      className="flex max-w-md flex-col gap-3"
      noValidate
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="settings-name">{t.settings.name}</Label>
        <Input
          id="settings-name"
          aria-invalid={!!errors.name}
          {...register('name')}
        />
        {errors.name && (
          <p role="alert" className="text-xs text-destructive">
            {errors.name.message}
          </p>
        )}
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t.settings.saving : t.settings.saveProfile}
        </Button>
        {message && (
          <p className="text-xs text-emerald-700 dark:text-emerald-400">
            {message}
          </p>
        )}
        {serverError && (
          <p role="alert" className="text-xs text-destructive">
            {serverError}
          </p>
        )}
      </div>
    </form>
  );
}

export function PasswordSettingsForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordChangeInput>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    setServerError(null);
    const result = await changePasswordAction(values);
    if (result.error) setServerError(result.error);
    else {
      reset();
      setMessage(t.settings.passwordChanged);
    }
  });

  return (
    <form
      onSubmit={onSubmit}
      className="flex max-w-md flex-col gap-3"
      noValidate
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="settings-current-password">
          {t.settings.currentPassword}
        </Label>
        <Input
          id="settings-current-password"
          type="password"
          autoComplete="current-password"
          aria-invalid={!!errors.currentPassword}
          {...register('currentPassword')}
        />
        {errors.currentPassword && (
          <p role="alert" className="text-xs text-destructive">
            {errors.currentPassword.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="settings-new-password">{t.settings.newPassword}</Label>
        <Input
          id="settings-new-password"
          type="password"
          autoComplete="new-password"
          aria-invalid={!!errors.newPassword}
          {...register('newPassword')}
        />
        {errors.newPassword && (
          <p role="alert" className="text-xs text-destructive">
            {errors.newPassword.message}
          </p>
        )}
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? t.settings.changingPassword
            : t.settings.changePassword}
        </Button>
        {message && (
          <p className="text-xs text-emerald-700 dark:text-emerald-400">
            {message}
          </p>
        )}
        {serverError && (
          <p role="alert" className="text-xs text-destructive">
            {serverError}
          </p>
        )}
      </div>
    </form>
  );
}
