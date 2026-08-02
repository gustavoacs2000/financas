import type { Metadata } from 'next';
import Link from 'next/link';

import { GoogleSignIn } from '@/components/auth/google-sign-in';
import { LoginForm } from '@/components/auth/login-form';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { googleEnabled } from '@/lib/auth';

export const metadata: Metadata = {
  title: `${t.auth.login.title} · ${t.app.name}`,
};

export default function LoginPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.auth.login.title}</CardTitle>
        <CardDescription>{t.auth.login.subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <LoginForm />
        {googleEnabled && <GoogleSignIn />}
        <p className="text-center text-sm text-muted-foreground">
          {t.auth.login.noAccount}{' '}
          <Link
            href="/register"
            className="font-medium text-foreground underline underline-offset-4"
          >
            {t.auth.login.registerLink}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
