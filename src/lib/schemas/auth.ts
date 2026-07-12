import { z } from 'zod';

import { t } from '@/i18n/pt-BR';

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email(t.validation.email));

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, t.validation.required),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, t.validation.nameMin).max(100),
  email: emailSchema,
  password: z.string().min(8, t.validation.passwordMin).max(200),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
