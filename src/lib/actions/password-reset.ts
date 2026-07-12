'use server';

import argon2 from 'argon2';

import { t } from '@/i18n/pt-BR';
import { clientIp } from '@/lib/client-ip';
import {
  signInWithCredentials,
  type ActionError,
} from '@/lib/credentials-sign-in';
import { db } from '@/lib/db';
import {
  RESET_CODE_TTL_MS,
  generateResetCode,
  hashResetCode,
  resetCodeMatches,
  resetCodeStatus,
} from '@/lib/domain/password-reset';
import { sendMail } from '@/lib/email';
import { RateLimiter } from '@/lib/rate-limit';
import { requestResetSchema, resetPasswordSchema } from '@/lib/schemas/auth';

/** Code requests: 3 per 15 minutes per e-mail+IP (each sends an e-mail). */
const requestLimiter = new RateLimiter({ max: 3, windowMs: 15 * 60 * 1000 });
/** Code verification attempts: 10 per 15 minutes per e-mail+IP. */
const verifyLimiter = new RateLimiter({ max: 10, windowMs: 15 * 60 * 1000 });

export async function requestPasswordResetAction(
  input: unknown,
): Promise<{ ok: true } | ActionError> {
  const parsed = requestResetSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.errors.generic };
  const { email } = parsed.data;

  if (!requestLimiter.consume(`${await clientIp()}:${email}`).ok) {
    return { error: t.auth.reset.errors.tooManyRequests };
  }

  const user = await db.user.findUnique({ where: { email } });
  if (user) {
    const code = generateResetCode();
    await db.$transaction(async (tx) => {
      // A new request invalidates any previous code.
      await tx.passwordResetCode.deleteMany({ where: { userId: user.id } });
      await tx.passwordResetCode.create({
        data: {
          userId: user.id,
          codeHash: hashResetCode(code),
          expiresAt: new Date(Date.now() + RESET_CODE_TTL_MS),
        },
      });
    });
    await sendMail({
      to: email,
      subject: t.auth.reset.emailSubject,
      text: t.auth.reset.emailBody(code),
    });
  }

  // Same response whether or not the e-mail exists (no user enumeration).
  return { ok: true };
}

export async function resetPasswordAction(
  input: unknown,
): Promise<ActionError> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.reset.errors.invalidCode };
  const { email, code, password } = parsed.data;

  if (!verifyLimiter.consume(`${await clientIp()}:${email}`).ok) {
    return { error: t.auth.reset.errors.tooManyRequests };
  }

  const invalid: ActionError = { error: t.auth.reset.errors.invalidCode };

  const user = await db.user.findUnique({
    where: { email },
    include: {
      passwordResetCodes: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });
  const record = user?.passwordResetCodes[0];
  if (!user || !record) return invalid;
  if (resetCodeStatus(record) !== 'ok') return invalid;

  if (!resetCodeMatches(code, record.codeHash)) {
    await db.passwordResetCode.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    return invalid;
  }

  const passwordHash = await argon2.hash(password);
  await db.$transaction(async (tx) => {
    await tx.passwordResetCode.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
  });

  // Password changed — sign the user in with the new credentials.
  return signInWithCredentials(email, password);
}
