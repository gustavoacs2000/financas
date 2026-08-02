import argon2 from 'argon2';
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { cache } from 'react';

import { db } from '@/lib/db';
import { loginSchema } from '@/lib/schemas/auth';

/** Deduped per request: refresh mutable profile data behind the JWT. */
const loadSessionUser = cache(async (id: string) => {
  return db.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true },
  });
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Credentials provider requires stateless JWT sessions.
  session: { strategy: 'jwt' },
  pages: { signIn: '/login' },
  providers: [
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

        const valid = await argon2.verify(
          user.passwordHash,
          parsed.data.password,
        );
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  callbacks: {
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
