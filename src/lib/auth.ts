import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import NextAuth from 'next-auth';
import type { Provider } from 'next-auth/providers';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { cache } from 'react';

import { t } from '@/i18n/pt-BR';
import { db } from '@/lib/db';
import { loginSchema } from '@/lib/schemas/auth';
import { createWorkspaceWithDefaultCategories } from '@/lib/workspace-setup';

/**
 * Google sign-in is opt-in per instance: it only appears when the operator
 * sets both env vars, so a default self-hosted install stays e-mail + password.
 */
export const googleEnabled =
  !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;

/** Deduped per request: refresh mutable profile data behind the JWT. */
const loadSessionUser = cache(async (id: string) => {
  return db.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true },
  });
});

/**
 * First Google sign-in provisions the local user and their "Pessoal"
 * workspace, matching what registerAction does for e-mail sign-ups. The
 * password hash is random and unusable — these accounts sign in via Google.
 */
async function findOrCreateOAuthUser(email: string, name: string) {
  const existing = await db.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true },
  });
  if (existing) return existing;

  return db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        name,
        passwordHash: await argon2.hash(randomBytes(32).toString('hex')),
      },
      select: { id: true, name: true, email: true },
    });
    await createWorkspaceWithDefaultCategories(tx, {
      ownerId: user.id,
      name: t.workspace.defaultName,
      type: 'PERSONAL',
    });
    return user;
  });
}

const providers: Provider[] = [
  Credentials({
    credentials: {
      email: {},
      password: {},
    },
    async authorize(credentials) {
      const parsed = loginSchema.safeParse(credentials);
      if (!parsed.success) return null;

      const user = await db.user.findUnique({
        where: { email: parsed.data.email },
      });
      if (!user) return null;

      const valid = await argon2.verify(user.passwordHash, parsed.data.password);
      if (!valid) return null;

      return { id: user.id, email: user.email, name: user.name };
    },
  }),
];

if (googleEnabled) {
  providers.push(
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Credentials provider requires stateless JWT sessions.
  session: { strategy: 'jwt' },
  pages: { signIn: '/login' },
  providers,
  callbacks: {
    /**
     * Google hands us a verified e-mail rather than a local user id, so the
     * local account is resolved (or created) before the JWT is minted.
     */
    async signIn({ user, account, profile }) {
      if (account?.provider !== 'google') return true;
      const email = profile?.email ?? user.email;
      if (!email || profile?.email_verified === false) return false;

      const local = await findOrCreateOAuthUser(
        email,
        profile?.name ?? user.name ?? email.split('@')[0],
      );
      user.id = local.id;
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.id = user.id;
        return token;
      }
      if (typeof token.id === 'string') {
        const stored = await loadSessionUser(token.id);
        // Self-heal stale sessions (user deleted, e.g. re-seed): returning
        // null invalidates the JWT and logs the browser out.
        if (!stored) return null;
        token.name = stored.name;
        token.email = stored.email;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      return session;
    },
  },
});
