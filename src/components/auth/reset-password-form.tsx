'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { t } from '@/i18n/pt-BR';
import {
  requestPasswordResetAction,
  resetPasswordAction,
} from '@/lib/actions/password-reset';
import {
  requestResetSchema,
  resetPasswordSchema,
  type RequestResetInput,
  type ResetPasswordInput,
} from '@/lib/schemas/auth';

export function ResetPasswordForm() {
  const [email, setEmail] = useState<string | null>(null);

  return email === null ? (
    <RequestCodeStep onSent={setEmail} />
  ) : (
    <ConfirmCodeStep email={email} />
  );
}

function RequestCodeStep({ onSent }: { onSent: (email: string) => void }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RequestResetInput>({
    resolver: zodResolver(requestResetSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await requestPasswordResetAction(values);
    if ('error' in result) {
      setServerError(result.error);
      return;
    }
    onSent(values.email);
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">{t.auth.reset.email}</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          aria-invalid={!!errors.email}
          {...register('email')}
        />
        {errors.email && (
          <p role="alert" className="text-sm text-destructive">
            {errors.email.message}
          </p>
        )}
      </div>
      {serverError && (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? t.auth.reset.sending : t.auth.reset.sendCode}
      </Button>
    </form>
  );
}

function ConfirmCodeStep({ email }: { email: string }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email, code: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await resetPasswordAction(values);
    if (result?.error) setServerError(result.error);
  });

  async function resend() {
    setResending(true);
    setServerError(null);
    const result = await requestPasswordResetAction({ email });
    if ('error' in result) setServerError(result.error);
    setResending(false);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <p role="status" className="text-sm text-muted-foreground">
        {t.auth.reset.codeSent}
      </p>
      <input type="hidden" {...register('email')} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="code">{t.auth.reset.code}</Label>
        <Input
          id="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder={t.auth.reset.codePlaceholder}
          maxLength={6}
          aria-invalid={!!errors.code}
          {...register('code')}
        />
        {errors.code && (
          <p role="alert" className="text-sm text-destructive">
            {errors.code.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="new-password">{t.auth.reset.newPassword}</Label>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          aria-describedby="new-password-hint"
          aria-invalid={!!errors.password}
          {...register('password')}
        />
        <p id="new-password-hint" className="text-xs text-muted-foreground">
          {t.auth.reset.newPasswordHint}
        </p>
        {errors.password && (
          <p role="alert" className="text-sm text-destructive">
            {errors.password.message}
          </p>
        )}
      </div>
      {serverError && (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? t.auth.reset.submitting : t.auth.reset.submit}
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={resending}
        onClick={resend}
      >
        {resending ? t.auth.reset.sending : t.auth.reset.resend}
      </Button>
    </form>
  );
}
