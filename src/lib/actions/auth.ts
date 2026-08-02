'use server';

import argon2 from 'argon2';

import { t } from '@/i18n/pt-BR';
import { signOut } from '@/lib/auth';
import { clientIp } from '@/lib/client-ip';
import {
  signInWithCredentials,
  type ActionError,
} from '@/lib/credentials-sign-in';
import { db } from '@/lib/db';
import { loginRateLimiter, registerRateLimiter } from '@/lib/rate-limit';
import { loginSchema, registerSchema } from '@/lib/schemas/auth';
import { createWorkspaceWithDefaultCategories } from '@/lib/workspace-setup';

export async function loginAction(input: unknown): Promise<ActionError> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.invalidCredentials };
  const { email, password } = parsed.data;

  const rateKey = `${await clientIp()}:${email}`;
  if (!loginRateLimiter.consume(rateKey).ok) {
    return { error: t.auth.errors.tooManyAttempts };
  }

  return signInWithCredentials(email, password);
}

export async function registerAction(input: unknown): Promise<ActionError> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };
  const { name, email, password } = parsed.data;

  if (!registerRateLimiter.consume(await clientIp()).ok) {
    return { error: t.auth.errors.tooManyAttempts };
  }

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return { error: t.auth.errors.emailTaken };

  const passwordHash = await argon2.hash(password);

  await db.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { name, email, passwordHash } });
    await createWorkspaceWithDefaultCategories(tx, {
      ownerId: user.id,
      name: t.workspace.defaultName,
      type: 'PERSONAL',
    });
  });

  return signInWithCredentials(email, password);
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: '/login' });
}
