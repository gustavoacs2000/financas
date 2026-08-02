'use server';

import argon2 from 'argon2';
import { revalidatePath } from 'next/cache';

import { t } from '@/i18n/pt-BR';
import { requireUser } from '@/lib/authz';
import { db } from '@/lib/db';
import { passwordChangeSchema, profileSchema } from '@/lib/schemas/settings';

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
