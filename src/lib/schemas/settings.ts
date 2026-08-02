import { z } from 'zod';

import { t } from '@/i18n/pt-BR';

export const profileSchema = z.object({
  name: z.string().trim().min(1, t.validation.nameRequired).max(100),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, t.validation.required),
  newPassword: z.string().min(8, t.validation.passwordMin).max(128),
});

/**
 * Account erasure (LGPD). Password plus a typed confirmation word, so the
 * action can never fire from a stray click or a CSRF-style replay.
 */
export const deleteAccountSchema = z.object({
  password: z.string().min(1, t.validation.required),
  confirmation: z
    .string()
    .refine(
      (value) => value.trim() === t.deleteAccount.confirmWord,
      t.deleteAccount.errors.mismatch,
    ),
});

export type ProfileInput = z.infer<typeof profileSchema>;
export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
