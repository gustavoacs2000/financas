'use server';

import argon2 from 'argon2';
import { AuthError } from 'next-auth';
import { headers } from 'next/headers';

import { t } from '@/i18n/pt-BR';
import { signIn, signOut } from '@/lib/auth';
import { db } from '@/lib/db';
import { loginRateLimiter } from '@/lib/rate-limit';
import { loginSchema, registerSchema } from '@/lib/schemas/auth';
import { createWorkspaceWithDefaultCategories } from '@/lib/workspace-setup';

export interface ActionError {
  error: string;
}

async function clientIp(): Promise<string> {
  const headerStore = await headers();
  return headerStore.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
}

/**
 * Signs in via the credentials provider. On success Auth.js redirects
 * (throws NEXT_REDIRECT, which must propagate); on failure we return a
 * generic error so the form can display it.
 */
async function signInWithCredentials(
  email: string,
  password: string,
): Promise<ActionError> {
  try {
    await signIn('credentials', { email, password, redirectTo: '/' });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: t.auth.errors.invalidCredentials };
    }
    throw error;
  }
  return { error: t.auth.errors.generic };
}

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
