import type { Metadata } from 'next';
import Link from 'next/link';

import { RegisterForm } from '@/components/auth/register-form';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';

export const metadata: Metadata = {
  title: `${t.auth.register.title} · ${t.app.name}`,
};

export default function RegisterPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.auth.register.title}</CardTitle>
        <CardDescription>{t.auth.register.subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <RegisterForm />
        <p className="text-center text-sm text-muted-foreground">
          {t.auth.register.hasAccount}{' '}
          <Link
            href="/login"
            className="font-medium text-foreground underline underline-offset-4"
          >
            {t.auth.register.loginLink}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
