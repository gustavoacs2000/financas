import { AuthError } from 'next-auth';

import { t } from '@/i18n/pt-BR';
import { signIn } from '@/lib/auth';

export interface ActionError {
  error: string;
}

/**
 * Signs in via the credentials provider. On success Auth.js redirects
 * (throws NEXT_REDIRECT, which must propagate); on failure we return a
 * generic error so the form can display it.
 *
 * NOT a server action on purpose — it must only be reachable through the
 * rate-limited actions that wrap it.
 */
export async function signInWithCredentials(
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
