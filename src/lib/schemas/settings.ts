import { z } from 'zod';

import { t } from '@/i18n/pt-BR';

export const profileSchema = z.object({
  name: z.string().trim().min(1, t.validation.nameRequired).max(100),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, t.validation.required),
  newPassword: z.string().min(8, t.validation.passwordMin).max(128),
});

export type ProfileInput = z.infer<typeof profileSchema>;
export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;
