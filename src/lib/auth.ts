import argon2 from 'argon2';
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { cache } from 'react';

import { db } from '@/lib/db';
import { loginSchema } from '@/lib/schemas/auth';

/** Deduped per request: does the user behind the JWT still exist? */
const userExists = cache(async (id: string): Promise<boolean> => {
  const user = await db.user.findUnique({
    where: { id },
    select: { id: true },
  });
  return !!user;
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
      // Self-heal stale sessions (user deleted, e.g. LGPD erase or re-seed):
      // returning null invalidates the JWT and logs the browser out.
      if (typeof token.id === 'string' && !(await userExists(token.id))) {
        return null;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      return session;
    },
  },
});
