import type { Metadata } from 'next';

import {
  PasswordSettingsForm,
  ProfileSettingsForm,
} from '@/components/settings/account-settings';
import { ThemeToggle } from '@/components/theme-toggle';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';
import { requireUser } from '@/lib/authz';
import { db } from '@/lib/db';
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
    </div>
  );
}
