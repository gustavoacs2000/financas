'use server';

import argon2 from 'argon2';
import { revalidatePath } from 'next/cache';

import { t } from '@/i18n/pt-BR';
import { requireUser } from '@/lib/authz';
import { signOut } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  deleteAccountSchema,
  passwordChangeSchema,
  profileSchema,
} from '@/lib/schemas/settings';

export interface ActionResult {
  error?: string;
}

export async function updateProfileAction(
  input: unknown,
): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { error: t.settings.errors.profileFailed };

  await db.user.update({
    where: { id: user.id },
    data: { name: parsed.data.name },
  });
  revalidatePath('/', 'layout');
  revalidatePath('/configuracoes');
  return {};
}

export async function changePasswordAction(
  input: unknown,
): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = passwordChangeSchema.safeParse(input);
  if (!parsed.success) return { error: t.settings.errors.passwordFailed };

  const stored = await db.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (
    !stored ||
    !(await argon2.verify(stored.passwordHash, parsed.data.currentPassword))
  ) {
    return { error: t.settings.errors.invalidPassword };
  }

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await argon2.hash(parsed.data.newPassword) },
  });
  return {};
}

/**
 * Right to erasure (LGPD): deletes the user and everything cascading from
 * them — owned workspaces with their accounts, transactions, budgets, goals
 * and invoices — then ends the session. Irreversible by design.
 */
export async function deleteUserAccountAction(
  input: unknown,
): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? t.deleteAccount.errors.failed,
    };
  }

  const stored = await db.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (
    !stored ||
    !(await argon2.verify(stored.passwordHash, parsed.data.password))
  ) {
    return { error: t.deleteAccount.errors.wrongPassword };
  }

  try {
    await db.user.delete({ where: { id: user.id } });
  } catch {
    return { error: t.deleteAccount.errors.failed };
  }

  // Clears the session cookie and redirects; throws NEXT_REDIRECT internally,
  // so it must be the last statement.
  await signOut({ redirectTo: '/login' });
  return {};
}
