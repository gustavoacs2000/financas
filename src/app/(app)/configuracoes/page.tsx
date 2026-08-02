import type { Metadata } from 'next';
import Link from 'next/link';

import {
  PasswordSettingsForm,
  ProfileSettingsForm,
} from '@/components/settings/account-settings';
import { DeleteAccountSection } from '@/components/settings/delete-account';
import { ThemeToggle } from '@/components/theme-toggle';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { requireUser } from '@/lib/authz';
import { db } from '@/lib/db';
import { cn } from '@/lib/utils';
import { listUserWorkspaces } from '@/lib/workspaces';

export const metadata: Metadata = {
  title: `${t.settings.title} · ${t.app.name}`,
};

export default async function SettingsPage() {
  const sessionUser = await requireUser();
  const [user, workspaces] = await Promise.all([
    db.user.findUnique({
      where: { id: sessionUser.id },
      select: { name: true, email: true, locale: true },
    }),
    listUserWorkspaces(),
  ]);
  if (!user) return null;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t.settings.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.settings.subtitle}
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>{t.settings.profile}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ProfileSettingsForm name={user.name} />
          <dl className="grid max-w-md grid-cols-[7rem_1fr] gap-2 border-t pt-4 text-sm">
            <dt className="text-muted-foreground">{t.settings.email}</dt>
            <dd>{user.email}</dd>
            <dt className="text-muted-foreground">{t.settings.locale}</dt>
            <dd>{user.locale}</dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.settings.security}</CardTitle>
        </CardHeader>
        <CardContent>
          <PasswordSettingsForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.settings.appearance}</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            {t.settings.appearanceHint}
          </p>
          <ThemeToggle />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.settings.workspaces}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-sm text-muted-foreground">
            {t.settings.workspaceHint}
          </p>
          <ul className="divide-y">
            {workspaces.map((workspace) => (
              <li
                key={workspace.id}
                className="grid gap-1 py-3 text-sm sm:grid-cols-[1fr_auto_auto] sm:gap-6"
              >
                <span className="font-medium">{workspace.name}</span>
                <span className="text-muted-foreground">
                  {t.workspace.types[workspace.type]} · {workspace.currency}
                </span>
                <span className="text-xs text-muted-foreground">
                  {workspace.timezone}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.settings.data}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{t.settings.dataHint}</p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/configuracoes/importar"
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              {t.imports.open}
            </Link>
            <Link
              href="/configuracoes/regras"
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              {t.rules.title}
            </Link>
          </div>
          <div className="flex flex-col gap-2 border-t pt-4">
            <p className="text-sm font-medium">{t.exports.title}</p>
            <p className="text-sm text-muted-foreground">{t.exports.hint}</p>
            <div className="flex flex-wrap gap-2">
              {/* Plain links: the route streams a file download, no JS needed. */}
              <a
                href="/api/exportar?formato=json"
                className={cn(buttonVariants({ variant: 'outline' }))}
              >
                {t.exports.json}
              </a>
              <a
                href="/api/exportar?formato=csv"
                className={cn(buttonVariants({ variant: 'outline' }))}
              >
                {t.exports.csv}
              </a>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-destructive">
            {t.settings.dangerZone}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DeleteAccountSection />
        </CardContent>
      </Card>
    </div>
  );
}
