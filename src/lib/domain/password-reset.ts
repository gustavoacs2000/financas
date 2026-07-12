import { createHash, randomInt, timingSafeEqual } from 'node:crypto';

/**
 * Password reset codes: 6 digits, short-lived, few attempts, single use.
 * Pure logic — persistence and e-mail delivery live in the server action.
 */

export const RESET_CODE_LENGTH = 6;
export const RESET_CODE_TTL_MS = 15 * 60 * 1000;
export const RESET_CODE_MAX_ATTEMPTS = 5;

/** Cryptographically random numeric code, zero-padded to 6 digits. */
export function generateResetCode(): string {
  return randomInt(0, 10 ** RESET_CODE_LENGTH)
    .toString()
    .padStart(RESET_CODE_LENGTH, '0');
}

/**
 * sha256 is enough here: the code is short-lived, attempt-limited and
 * random — the hash only protects against a leaked database snapshot.
 */
export function hashResetCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

export function resetCodeMatches(code: string, codeHash: string): boolean {
  const a = Buffer.from(hashResetCode(code), 'hex');
  const b = Buffer.from(codeHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export type ResetCodeStatus = 'ok' | 'expired' | 'consumed' | 'blocked';

export interface ResetCodeRecord {
  expiresAt: Date;
  attempts: number;
  consumedAt: Date | null;
}

/** Whether a stored code can still be tried. */
export function resetCodeStatus(
  record: ResetCodeRecord,
  now: Date = new Date(),
): ResetCodeStatus {
  if (record.consumedAt) return 'consumed';
  if (record.attempts >= RESET_CODE_MAX_ATTEMPTS) return 'blocked';
  if (now.getTime() > record.expiresAt.getTime()) return 'expired';
  return 'ok';
}
